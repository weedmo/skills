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
  "skills/model-routing/SKILL.md": 700,
  "skills/loop-gates/SKILL.md": 700,
  "plugins/matt-loop-codex/skills/matt-auto/SKILL.md": 1600,
  "plugins/matt-loop-claude/skills/matt-auto/SKILL.md": 1500,
  "plugins/matt-loop-claude/skills/pr-babysit/SKILL.md": 1100,
  // 2026-12-03 split: SKILL.md keeps what every invocation needs; the rest moved
  // to references read only on the path that needs them.
  "plugins/auto-loop-codex/skills/autocode/SKILL.md": 750,
  "plugins/auto-loop-claude/skills/autocode/SKILL.md": 750,
  "skills/loop-report/SKILL.md": 900,
  "skills/pr-visual/SKILL.md": 950,
  "plugins/matt-loop-claude/skills/matt-design/SKILL.md": 900,
};
// What one invocation reads together. Name -> [files, cap].
const M = "plugins/matt-loop", A = "plugins/auto-loop";
const CHAINS = {
  "matt-auto chain (Codex)": [[`${M}-codex/skills/matt-auto/SKILL.md`, `${M}-codex/skills/matt-auto/references/execution-core.md`,
    "skills/loop-report/SKILL.md", "skills/model-routing/SKILL.md", "skills/loop-gates/SKILL.md"], 4600],
  ...Object.fromEntries(["claude", "codex"].flatMap((e) => [
    [`autocode run (${e})`, [[`${A}-${e}/skills/autocode/SKILL.md`, `${A}-${e}/skills/autocode/references/run.md`], 3650]],
    [`autocode init (${e})`, [[`${A}-${e}/skills/autocode/SKILL.md`, `${A}-${e}/skills/autocode/references/init.md`], 1450]],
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
// Texts shipped in both matt-loop roots; the copies must not drift.
const CORE = "skills/matt-auto/references/execution-core.md";
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
for (const [file, label] of [[CORE, "matt-auto execution core"], ["skills/matt-fix/SKILL.md", "matt-fix"], ["skills/matt-design/SKILL.md", "matt-design"]]) {
  const same = read(`plugins/matt-loop-codex/${file}`) === read(`plugins/matt-loop-claude/${file}`);
  if (!same) bad++;
  console.log(`  ${same ? "✓" : "✗"} ${label} identical in both editions`);
}
process.exit(bad ? 1 : 0);
