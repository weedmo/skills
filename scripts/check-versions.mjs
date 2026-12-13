#!/usr/bin/env node
// Every plugin's version must agree across its manifests and the marketplace.
// weed-harness: .claude-plugin/plugin.json, .codex-plugin/plugin.json, marketplace root + entry.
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

add("weed-harness", "package.json", read("package.json").version);
for (const m of [market, read(".agents/plugins/marketplace.json")]) {
  if (m.plugins.length !== 1 || m.plugins[0].name !== "weed-harness") throw Error("Expected one weed-harness listing");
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
