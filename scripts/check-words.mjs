#!/usr/bin/env node
// Word-count caps for the entry skills and what one invocation reads together.
// `wc -w` semantics: whitespace-separated tokens. Exit 1 when any cap is exceeded.
// Lower a cap when a diet earns it, never raise one.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAPS = {
  "runtime/skills/design/SKILL.md": 500,
  "runtime/skills/teach-me/SKILL.md": 500,
  "runtime/skills/zoom-out/SKILL.md": 550,
  "runtime/skills/pair-loop/SKILL.md": 850,
  "runtime/skills/auto-loop/SKILL.md": 750,
  "runtime/skills/fix-anything/SKILL.md": 950,
  "runtime/skills/review-gate/SKILL.md": 650,
  "runtime/skills/loop-report/SKILL.md": 800,
  "runtime/skills/loop-gates/SKILL.md": 700,
};
// What one invocation reads together. Name -> [files, cap].
const CHAINS = {
  "auto-loop run": [["runtime/skills/auto-loop/SKILL.md", "runtime/skills/auto-loop/references/run.md"], 3500],
  "auto-loop init": [["runtime/skills/auto-loop/SKILL.md", "runtime/skills/auto-loop/references/init.md"], 1450],
  "teach-me": [["runtime/skills/teach-me/SKILL.md", "runtime/skills/teach-me/references/drawing.md"], 2100],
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
