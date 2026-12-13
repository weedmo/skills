#!/usr/bin/env node
// Word-count caps for the skills a matt-auto run reads (harness-diet-b, goal 5 / D9).
// `wc -w` semantics: whitespace-separated tokens. Exit 1 when any cap is exceeded.
// The spec asked for 3,500 / 3,500 / 8,500; D6 (delete only rules that lost their basis)
// stopped the diet at the values below. Lower a cap when a future diet earns it, never raise one.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAPS = {
  "runtime/skills/model-routing/SKILL.md": 700,
  "runtime/skills/loop-gates/SKILL.md": 700,
  "runtime/codex/skills/matt-auto/SKILL.md": 700,
  "runtime/claude/skills/matt-auto/SKILL.md": 700,
  // 2026-12-03 split: SKILL.md keeps what every invocation needs; the rest moved
  // to references read only on the path that needs them.
  "runtime/codex/skills/autocode/SKILL.md": 750,
  "runtime/claude/skills/autocode/SKILL.md": 750,
  "runtime/skills/loop-report/SKILL.md": 900,
  "runtime/skills/pr-visual/SKILL.md": 950,
  "runtime/skills/matt-design/SKILL.md": 900,
};
// What one invocation reads together. Name -> [files, cap].

const CHAINS = {
  "matt-auto chain (Codex)": [[`runtime/codex/skills/matt-auto/SKILL.md`, `runtime/codex/skills/matt-auto/references/ship.md`,
    "runtime/skills/loop-report/SKILL.md", "runtime/skills/model-routing/SKILL.md", "runtime/skills/loop-gates/SKILL.md"], 3500],
  ...Object.fromEntries(["claude", "codex"].flatMap((e) => [
    [`autocode run (${e})`, [[`runtime/${e}/skills/autocode/SKILL.md`, `runtime/${e}/skills/autocode/references/run.md`], 3650]],
    [`autocode init (${e})`, [[`runtime/${e}/skills/autocode/SKILL.md`, `runtime/${e}/skills/autocode/references/init.md`], 1450]],
  ])),
};

const words = (file) => fs.readFileSync(path.join(root, file), "utf8").split(/\s+/).filter(Boolean).length;

let bad = 0;
for (const [file, cap] of Object.entries(CAPS)) {
  const n = words(file);
  const ok = n <= cap;
  if (!ok) bad++;
  console.log(`  ${ok ? "✓" : "✗"} ${file} ${n} words (cap ${cap})`);
}
for (const [name, [files, cap]] of Object.entries(CHAINS)) {
  const n = files.reduce((sum, f) => sum + words(f), 0);
  if (n > cap) bad++;
  console.log(`  ${n <= cap ? "✓" : "✗"} ${name} ${n} words (cap ${cap})`);
}
process.exit(bad ? 1 : 0);
