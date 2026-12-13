import test from "node:test";
import assert from "node:assert/strict";
import { check, frontmatter, MAX_BYTES } from "../check-frontmatter.mjs";

const interactive = [
  "skills/setup/SKILL.md",
  ...["claude", "codex"].flatMap((e) =>
    ["grilling", "improve-codebase-architecture", "matt-design", "matt-fix"].map((s) => `plugins/matt-loop-${e}/skills/${s}/SKILL.md`)),
];
const ok = "---\nname: x\nbackground: false\n---\nbody";
const run = (files) => check(Object.keys(files), (f) => files[f]);
const base = Object.fromEntries(interactive.map((f) => [f, ok]));

test("frontmatter is the block between the two --- lines", () => {
  assert.equal(frontmatter("---\nname: a\ndescription: b\n---\n# A"), "name: a\ndescription: b");
  assert.equal(frontmatter("# no frontmatter"), null);
});

test("a skill whose frontmatter is over the cap is reported", () => {
  const big = `---\ndescription: "${"x".repeat(MAX_BYTES)}"\n---\n`;
  assert.deepEqual(run({ ...base, "skills/big/SKILL.md": big }).length, 1);
  assert.deepEqual(run({ ...base, "plugins/p/agents/a.md": big }).length, 1);
  assert.deepEqual(run({ ...base, "skills/big/references/notes.md": big }), []);
});

test("an interactive skill without background: false is reported", () => {
  assert.deepEqual(run(base), []);
  assert.deepEqual(run({ ...base, "skills/setup/SKILL.md": "---\nname: setup\n---\n" }), ["skills/setup/SKILL.md lacks `background: false`"]);
});
