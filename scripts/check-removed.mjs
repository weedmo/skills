#!/usr/bin/env node
// Names a skill diet removed must not come back in live files. Historical design
// records (docs/design, docs/superpowers, docs/troubleshooting) keep them on purpose;
// `allow` lists the live files that still name one deliberately (the installer's
// legacy-cleanup list, legacy-spec compatibility notes). Exit 1 on any other hit.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HISTORY = [/^docs\/design\//, /^docs\/superpowers\//, /^docs\/troubleshooting\//];
const SELF = ["scripts/check-removed.mjs", "scripts/tests/test_check_removed.mjs"];

// name -> live files allowed to mention it
export const REMOVED = {
  "matt-answer": ["scripts/install.mjs"], // decision delegate roles, removed with answer-routing (9.0.0)
  "answer-routing": [],
  "supervised-execution": [],
  "hc-worker-prompt": [],
  "jev-decision": [], // Jev tooling, removed in 9.2.0
  "interview-report": ["scripts/install.mjs"], // folded into loop-report / matt-design (8.0.0)
  "autocode-board": ["scripts/install.mjs"],
  "execution-core": [], // matt-auto direct (matt-loop 9.0.0): the procedure is SKILL.md alone
  "matt-auto-log": [],
  "setup-matt-pocock-skills": [], // vendored skills no loop follows, dropped in matt-loop 9.0.0
  "to-spec": [],
  "design-map": [
    "scripts/install.mjs",
    "README.md",
    "plugins/matt-loop-claude/skills/matt-auto/SKILL.md",
    "plugins/matt-loop-codex/skills/matt-auto/SKILL.md",
    "plugins/matt-loop-claude/skills/matt-design/references/spec-contract.md",
    "plugins/matt-loop-codex/skills/matt-design/references/spec-contract.md",
  ],
};

export function findRemoved(files, read) {
  const hits = [];
  for (const file of files) {
    if (SELF.includes(file) || HISTORY.some((re) => re.test(file))) continue;
    let text;
    try { text = read(file); } catch { continue; }
    if (text.includes("\0")) continue; // binary
    for (const [name, allow] of Object.entries(REMOVED)) {
      if (!allow.includes(file) && text.includes(name)) hits.push({ file, name });
    }
  }
  return hits;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const hits = findRemoved(files, (f) => fs.readFileSync(path.join(root, f), "utf8"));
  for (const h of hits) console.error(`  ✗ ${h.file} names removed "${h.name}"`);
  if (!hits.length) console.log(`  ✓ no removed names in live files (${Object.keys(REMOVED).length} checked)`);
  process.exit(hits.length ? 1 : 0);
}
