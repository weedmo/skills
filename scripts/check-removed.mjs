#!/usr/bin/env node
// Names a skill diet removed must not come back in live files. Historical design
// records (docs/design, docs/history.md) keep them on purpose;
// `allow` lists the live files that still name one deliberately (the installer's
// legacy-cleanup list, legacy-spec compatibility notes). Exit 1 on any other hit.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HISTORY = [/^docs\/design\//, /^docs\/history\.md$/];
const SELF = ["scripts/check-removed.mjs", "scripts/tests/test_check_removed.mjs"];

// name -> live files allowed to mention it
export const REMOVED = {
  "matt-answer": [], // decision delegate roles, removed with answer-routing (9.0.0)
  "answer-routing": [],
  "supervised-execution": [],
  "hc-worker-prompt": [],
  "jev-decision": [], // Jev tooling, removed in 9.2.0
  "interview-report": [], // folded into loop-report / matt-design (8.0.0)
  "autocode-board": [],
  "execution-core": [], // matt-auto direct (matt-loop 9.0.0): the procedure is SKILL.md alone
  "matt-auto-log": [],
  "setup-matt-pocock-skills": [], // vendored skills no loop follows, dropped in matt-loop 9.0.0
  "to-spec": [],
  "design-map": ["runtime/skills/design/references/spec-contract.md"],
  // weed-harness 11: one design, one build loop, one experiment loop, one page skill
  "matt-auto": [],
  "matt-design": ["runtime/skills/design/references/spec-contract.md"],
  "matt-fix": [],
  "qa-gate": [],
  "model-routing": [],
  "gate-route": [],
  "hc-workers": [],
  "html-plan": [],
  "pr-visual": [],
  "strategist-max": [],
  "install.mjs": [],
  // a helper nothing installed, and an MCP server no procedure called
  "worktree-spawn": [],
  "compare_results": [],
  "verify_equivalence": [],
  "check_gates": [],
  "render_changes": [],
  // folded into fix-anything and design, or left to pstack
  "diagnosing-bugs": [],
  "improve-codebase-architecture": [],
  "codebase-design": [],
  "domain-modeling": [],
  "sync-upstream": [],
  "mattpocock.lock": [],
  "loop-gates": [],
  "unlazy": [".gitignore"],
  "pr-babysit": [],
  "experimenter-default": [],
  "experimenter-deep": [],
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
