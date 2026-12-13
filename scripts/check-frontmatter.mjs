#!/usr/bin/env node
// Frontmatter checks for every skill, command and agent file.
// 1. Size: Claude Code 2.1.340+ does not load a skill, command or agent whose frontmatter
//    is over 64 KB. The cap here is 64,000 bytes so either reading of "KB" is covered.
// 2. Interactive skills: Claude Code 2.1.337+ can send a running skill to the background;
//    the skills that talk with the user carry `background: false` to stay in the conversation.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const MAX_BYTES = 64_000;
const TARGET = /(^|\/)(skills\/[^/]+\/SKILL\.md|commands\/[^/]+\.md|agents\/[^/]+\.md)$/;
const INTERACTIVE = [
  "skills/setup/SKILL.md",
  ...["claude", "codex"].flatMap((e) =>
    ["grilling", "improve-codebase-architecture", "matt-design", "matt-fix"].map((s) => `plugins/matt-loop-${e}/skills/${s}/SKILL.md`)),
];

// The text between the opening `---` line and the closing one, or null when there is none.
export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(text);
  return m ? m[1] : null;
}

export function check(files, read) {
  const problems = [];
  for (const file of files) {
    if (!TARGET.test(file)) continue;
    const fm = frontmatter(read(file));
    if (fm === null) continue;
    const bytes = Buffer.byteLength(fm, "utf8");
    if (bytes > MAX_BYTES) problems.push(`${file} frontmatter is ${bytes} bytes (cap ${MAX_BYTES})`);
  }
  for (const file of INTERACTIVE) {
    const fm = files.includes(file) ? frontmatter(read(file)) : null;
    if (fm === null || !/^background:\s*false\s*$/m.test(fm)) problems.push(`${file} lacks \`background: false\``);
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const problems = check(files, (f) => fs.readFileSync(path.join(root, f), "utf8"));
  for (const p of problems) console.error(`  ✗ ${p}`);
  if (!problems.length) console.log(`  ✓ frontmatter under ${MAX_BYTES} bytes; ${INTERACTIVE.length} interactive skills stay in the conversation`);
  process.exit(problems.length ? 1 : 0);
}
