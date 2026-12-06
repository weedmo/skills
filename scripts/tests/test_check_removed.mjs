import test from "node:test";
import assert from "node:assert/strict";
import { findRemoved } from "../check-removed.mjs";

const run = (files) => findRemoved(Object.keys(files), (f) => files[f]);

test("a removed name in a live file is reported", () => {
  assert.deepEqual(run({ "skills/model-routing/SKILL.md": "use matt-answer-deep" }), [
    { file: "skills/model-routing/SKILL.md", name: "matt-answer" },
  ]);
});

test("historical design records and allowed files pass", () => {
  assert.deepEqual(run({
    "docs/design/harness-diet.md": "answer-routing was removed",
    "scripts/install.mjs": '"interview-report",',
    "README.md": "`design-map: 1` specs remain accepted",
  }), []);
});

test("an allowance is per name, not per file", () => {
  assert.deepEqual(run({ "README.md": "design-map and matt-answer" }), [{ file: "README.md", name: "matt-answer" }]);
});
