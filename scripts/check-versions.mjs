#!/usr/bin/env node
// Every plugin's version must agree across its manifests and the marketplace.
// weed-harness: .claude-plugin/plugin.json, .codex-plugin/plugin.json, marketplace root + entry.
// pstack (plugins/pstack) is released with it and carries the same version.
import fs from "node:fs";
import path from "node:path";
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
for (const host of [".claude-plugin", ".codex-plugin"]) add("pstack", `plugins/pstack/${host}/plugin.json`, read(`plugins/pstack/${host}/plugin.json`).version);
add("pstack", "package.json", read("package.json").version);
for (const m of [market, read(".agents/plugins/marketplace.json")]) {
  if (m.plugins.map((p) => p.name).join() !== "weed-harness,pstack") throw Error("Expected the weed-harness and pstack listings");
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

process.exit(bad ? 1 : 0);
