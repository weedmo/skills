#!/usr/bin/env node
// Every plugin's version must agree across its manifests and the marketplace.
// weed-harness: .claude-plugin/plugin.json, .codex-plugin/plugin.json, marketplace root + entry.
// each plugins/<name>-claude / <name>-codex root: its manifest, grouped by the manifest's
// `name` (matt-loop, auto-loop) so both roots and the marketplace entry must agree.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

const seen = {}; // plugin -> [{file, version}]
const add = (plugin, file, version) => (seen[plugin] ||= []).push({ file, version });

add("weed-harness", ".claude-plugin/plugin.json", read(".claude-plugin/plugin.json").version);
add("weed-harness", ".codex-plugin/plugin.json", read(".codex-plugin/plugin.json").version);
const market = read(".claude-plugin/marketplace.json");
add("weed-harness", ".claude-plugin/marketplace.json (root)", market.version);
for (const entry of market.plugins) add(entry.name, ".claude-plugin/marketplace.json (plugins)", entry.version);

for (const dir of fs.readdirSync(path.join(root, "plugins"))) {
  for (const manifest of [".claude-plugin/plugin.json", ".codex-plugin/plugin.json"]) {
    const file = path.join("plugins", dir, manifest);
    if (!fs.existsSync(path.join(root, file))) continue;
    const m = read(file);
    add(m.name, file, m.version);
  }
}

let bad = 0;
for (const [plugin, rows] of Object.entries(seen)) {
  const versions = new Set(rows.map((r) => r.version));
  if (versions.size === 1) {
    console.log(`  ✓ ${plugin} ${rows[0].version} (${rows.length} files)`);
    continue;
  }
  bad++;
  console.error(`  ✗ ${plugin} disagrees:`);
  for (const r of rows) console.error(`      ${r.version}  ${r.file}`);
}

// A loop's Claude manifest declares its weed-harness range in `dependencies`
// (Claude Code checks it at load; Codex manifests have no such field). Every
// "weed-harness X.Y+" sentence shipped for that loop must name the range's floor,
// and the current weed-harness must satisfy the range.
const harness = read(".claude-plugin/plugin.json").version;
const num = (v) => v.split(".").map(Number);
const cmp = (a, b) => { for (let i = 0; i < 3; i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
export function rangeFloor(range) {
  const m = /^(\^|>=)\s*(\d+)\.(\d+)(?:\.(\d+))?$/.exec(range);
  if (!m) return null;
  return { op: m[1], floor: `${m[2]}.${m[3]}`, min: [+m[2], +m[3], +(m[4] || 0)] };
}
const satisfies = (version, r) => cmp(num(version), r.min) >= 0 && (r.op !== "^" || num(version)[0] === r.min[0]);
const textFiles = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true })
  .filter((f) => /\.(md|json)$/.test(f)).map((f) => path.join(dir, f));
for (const dir of fs.readdirSync(path.join(root, "plugins")).filter((d) => d.endsWith("-claude"))) {
  const manifest = path.join("plugins", dir, ".claude-plugin/plugin.json");
  const m = read(manifest);
  const dep = (m.dependencies || []).find((d) => typeof d === "object" && d.name === "weed-harness");
  if (!dep) {
    bad++;
    console.error(`  ✗ ${manifest} declares no weed-harness dependency`);
    continue;
  }
  const r = rangeFloor(dep.version);
  if (!r) {
    bad++;
    console.error(`  ✗ ${manifest}: weed-harness range "${dep.version}" is not ^X.Y or >=X.Y`);
    continue;
  }
  const loop = m.name;
  const files = [...textFiles(path.join("plugins", dir)), ...textFiles(path.join("plugins", dir.replace(/-claude$/, "-codex")))];
  const texts = files.map((f) => [f, fs.readFileSync(path.join(root, f), "utf8")]);
  texts.push([".claude-plugin/marketplace.json (entry)", market.plugins.find((p) => p.name === loop)?.description || ""]);
  texts.push(["README.md (table row)", (fs.readFileSync(path.join(root, "README.md"), "utf8").match(new RegExp(`^\\| \`${loop}\` \\|.*$`, "m")) || [""])[0]]);
  const wrong = [];
  for (const [f, t] of texts) for (const [, v] of t.matchAll(/weed-harness (\d+\.\d+)\+/g)) if (v !== r.floor) wrong.push(`${f} says ${v}+`);
  if (!satisfies(harness, r)) wrong.push(`weed-harness ${harness} is outside ${dep.version}`);
  if (wrong.length) {
    bad++;
    console.error(`  ✗ ${loop} requires weed-harness ${dep.version}:`);
    for (const w of wrong) console.error(`      ${w}`);
  } else console.log(`  ✓ ${loop} requires weed-harness ${dep.version} (text says ${r.floor}+; ${harness} satisfies it)`);
}
// Claude Code 2.1.340+ delivers an edit to a plugin's marketplace listing only with a new
// version or a reinstall. So against the base commit (VERSION_BASE, else the merge base with
// origin/main), a marketplace entry, or the marketplace's own fields, that changed while its
// version stayed the same fails.
const without = (o, ...keys) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const resolve = (ref) => { try { return ref && git("rev-parse", "--verify", `${ref}^{commit}`); } catch { return null; } };
let base = resolve(process.env.VERSION_BASE);
if (!base) try { base = git("merge-base", "HEAD", "origin/main"); } catch { base = null; }
let before = null;
if (base) try { before = JSON.parse(git("show", `${base}:.claude-plugin/marketplace.json`)); } catch { before = null; }
if (!before) {
  console.log("  - marketplace listing check skipped: no base commit (shallow clone or no origin/main)");
} else {
  const stale = [];
  if (without(before, "version", "plugins") !== without(market, "version", "plugins") && before.version === market.version) stale.push(`marketplace (${market.version})`);
  for (const entry of market.plugins) {
    const old = before.plugins.find((p) => p.name === entry.name);
    if (old && without(old, "version") !== without(entry, "version") && old.version === entry.version) stale.push(`${entry.name} (${entry.version})`);
  }
  if (stale.length) {
    bad++;
    console.error(`  ✗ marketplace listing changed since ${base.slice(0, 7)} without a version bump: ${stale.join(", ")}`);
  } else console.log(`  ✓ marketplace listing changes since ${base.slice(0, 7)} come with a version bump`);
}
process.exit(bad ? 1 : 0);
