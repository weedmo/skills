#!/usr/bin/env node
// plugins/pstack is the part of pstack this harness uses, generated from the commit in
// pstack.lock.json. Never edit it by hand: change the lists here and build again.
//   pstack.mjs build <checkout of the pinned commit>   regenerate plugins/pstack
//   pstack.mjs check                                   offline: links, imports, versions, callers
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = path.join(root, "plugins", "pstack");

// Skills a weed-harness procedure or the README names.
const USED = [
  "babysit", "correct", "in-your-own-words", "no-comments", "recall", "statechart", "unslop",
  "principle-exhaust-the-design-space", "principle-explain-the-number",
  "principle-prove-it-works", "principle-subtract-before-you-add",
];
// Skills those call in turn.
const CALLED = [
  "architect", "benchmark-checklist", "fix-ci", "fix-merge-conflicts", "get-pr-comments", "why",
  "principle-fix-root-causes", "principle-redesign-from-first-principles",
];
export const KEEP = [...USED, ...CALLED].sort();

// Files the kept skills read from skills that are not kept. Without a SKILL.md the
// directory is not a skill, and the upstream relative links keep working.
const TOOLS = "skills/poteto-mode";
const SUPPORT = [
  "LICENSE",
  "agents/comment-sicko.md",
  "skills/reflect/scripts/claude-project-dir.mjs",
  `${TOOLS}/references/agents/comment-sicko.md`,
  `${TOOLS}/references/bugbot-triage.md`,
  `${TOOLS}/references/cloud-session-pr-reads.md`,
  `${TOOLS}/references/licenses`,
  `${TOOLS}/scripts/bootstrap.ts`,
  `${TOOLS}/scripts/bun.lock`,
  `${TOOLS}/scripts/package.json`,
  `${TOOLS}/scripts/watch-pr`,
];
const SKIP = [
  /^skills\/statechart\/scripts\/test\//,
  /\/watch-pr\/(replay\/|ship|live-merge-safety|types\.compile)/,
  /\.test(-helper)?\.ts$/,
];

// The Codex mapping upstream covers every pstack skill; this one covers the kept ones.
const CODEX_TOOLS = `${TOOLS}/references/codex-tools.md`;

const OTHER_HOSTS = ["GitHub Copilot:copilot", "Muse:muse", "Antigravity:agy"].map((h) => {
  const [name, file] = h.split(":");
  return [`On ${name}, read the [platform mapping](../poteto-mode/references/${file}-tools.md), including its per-skill notes, before following this skill.\n\n`, ""];
});
const EFFORT = " Pick each subagent's reasoning level for the job, per the Subagents section of the **poteto-mode** skill.";
const SICKO = [["`/how` and `/why` read our code, so they cannot prove", "`/why` reads our code, so it cannot prove"]];
// Upstream sentences that point at something not kept. Each must match exactly once, so
// an upstream rewording fails the build instead of shipping a dead reference.
const EDITS = {
  "agents/comment-sicko.md": SICKO,
  [`${TOOLS}/references/agents/comment-sicko.md`]: SICKO,
  [`${TOOLS}/references/bugbot-triage.md`]: [["the Babysit playbook (`../playbooks/babysit.md`)", "the **babysit** skill"]],
  "skills/architect/SKILL.md": [
    ...OTHER_HOSTS,
    ["For a large or contested design, run the **arena** skill instead of sketching alone.\n\n", ""],
  ],
  "skills/babysit/SKILL.md": [
    ...OTHER_HOSTS,
    [/Inside poteto-mode, the \*\*Babysit\*\* playbook .*\n\n/, ""],
    [", and you are not already inside a poteto-mode run (the playbook owns that case)", ""],
    ["; inside poteto-mode the Babysit playbook owns the request and starts only when asked", "; it starts only when asked"],
    ["- Use `interrogate` before opening if the diff is contested; once open, babysit takes over.\n", ""],
  ],
  "skills/no-comments/SKILL.md": [
    ...OTHER_HOSTS,
    [`${EFFORT} Do not restate its rules.`, ""],
    [" (edit there, rerun `tools/generate.mjs`)", " upstream"],
    ["; `/setup-pstack` writes it and lists its path per runtime", " (`~/.claude/pstack-models.md` on Claude Code)"],
  ],
  "skills/benchmark-checklist/SKILL.md": [["Vet the **Perf issue** playbook's baseline before the playbook plans from it", "Vet the baseline before you plan from it"], ["Vet the **Hillclimb** playbook's harness", "Vet a measurement harness"]],
  "skills/recall/SKILL.md": [
    ...OTHER_HOSTS,
    ["One specific prior chat to resume is the `session-pickup` playbook, not this. Turning habits into a durable skill is `automate-me`.", "One specific prior chat to resume is not this: read that transcript directly."],
    [EFFORT, ""],
  ],
  "skills/why/SKILL.md": [...OTHER_HOSTS, [" Use how for runtime behavior.", ""]],
};

const read = (file) => fs.readFileSync(file, "utf8");
const json = (file) => JSON.parse(read(file));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
export function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [path.relative(base, p).split(path.sep).join("/")];
  });
}

export function applyEdits(file, text, edits) {
  for (const [from, to] of edits) {
    const n = text.split(from).length - 1;
    if (n !== 1) throw Error(`${file}: expected one match, found ${n}: ${from}`);
    text = text.replace(from, () => to);
  }
  return text;
}

// Mentions of skills that were left out. A hyphenated name counts anywhere; a plain word
// ("how", "teach") only where it is written as a skill.
export function droppedRefs(text, dropped) {
  return dropped.filter((s) =>
    (s.includes("-")
      ? new RegExp(`(?<![\\w-])${s}(?![\\w-])(?!/(references|scripts)/)`)
      : new RegExp(`(\\*\\*|\`[/$]?|pstack:|skills/|\\.\\./|(?<![\\w/.])/)${s}(?!/(references|scripts)/)(\\*\\*|\`|/|\\b(?![-\\w./]))`)
    ).test(text));
}

export function manifests(version) {
  const base = {
    name: "pstack",
    version,
    description: `The ${KEEP.length} pstack skills weed-harness uses. Original pstack by Lauren Tan (poteto), port by Michael Denyer.`,
    author: { name: "Michael Denyer", url: "https://github.com/michael-denyer" },
    homepage: "https://github.com/michael-denyer/pstack-claude",
    repository: "https://github.com/weedmo/skills",
    license: "MIT",
  };
  return {
    ".claude-plugin/plugin.json": base,
    ".codex-plugin/plugin.json": {
      ...base,
      skills: "./skills/",
      interface: {
        displayName: "pstack",
        shortDescription: "The pstack skills weed-harness uses",
        longDescription: base.description,
        developerName: "Michael Denyer (port of Lauren Tan's pstack)",
        category: "Coding",
        capabilities: ["Read", "Write"],
      },
    },
  };
}
export function writeManifests(version) {
  for (const [file, data] of Object.entries(manifests(version)))
    write(path.join(OUT, file), JSON.stringify(data, null, 2) + "\n");
}

function build(checkout) {
  const lock = json(path.join(root, "pstack.lock.json"));
  const head = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (head !== lock.commit) throw Error(`${checkout} is at ${head}, pstack.lock.json pins ${lock.commit}`);
  const src = path.join(checkout, "plugins", "pstack");
  const all = fs.readdirSync(path.join(src, "skills")).filter((s) => fs.existsSync(path.join(src, "skills", s, "SKILL.md")));
  const dropped = all.filter((s) => !KEEP.includes(s));

  const files = [...KEEP.map((s) => `skills/${s}`), ...SUPPORT]
    .flatMap((p) => (fs.statSync(path.join(src, p)).isDirectory() ? walk(path.join(src, p)).map((f) => `${p}/${f}`) : [p]))
    .filter((f) => !SKIP.some((re) => re.test(f)));
  for (const f of Object.keys(EDITS)) if (!files.includes(f)) throw Error(`EDITS names ${f}, which is not copied`);

  const texts = new Map(files.filter((f) => f.endsWith(".md")).map((f) => [f, applyEdits(f, read(path.join(src, f)), EDITS[f] ?? [])]));
  const dead = [...texts].filter(([f]) => !f.includes("/licenses/")).flatMap(([f, t]) => droppedRefs(t, dropped).map((s) => `${f} names ${s}`));
  // Playbooks belong to poteto-mode, which is not kept.
  for (const [f, t] of texts) if (/playbook/i.test(t)) dead.push(`${f} names a playbook`);
  if (dead.length) throw Error(`References to skills that are not kept (add to CALLED or EDITS):\n  ${dead.join("\n  ")}`);

  fs.rmSync(OUT, { recursive: true, force: true });
  for (const f of files) {
    const to = path.join(OUT, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(src, f), to);
    if (EDITS[f]) fs.writeFileSync(to, texts.get(f));
  }
  write(path.join(OUT, CODEX_TOOLS), read(path.join(root, "scripts", "pstack", "codex-tools.md")));
  writeManifests(json(path.join(root, "package.json")).version);
  console.log(`  ✓ plugins/pstack: ${KEEP.length} of ${all.length} skills, ${files.length} files from ${lock.commit.slice(0, 12)}`);
}

// Skills the weed-harness procedures ask pstack for.
export function callers(text) {
  return [...text.matchAll(/pstack `([a-z][a-z-]*)`|[/$]pstack:([a-z][a-z-]*)/g)].map((m) => m[1] ?? m[2]);
}

export function check() {
  const problems = [];
  const version = json(path.join(root, "package.json")).version;
  for (const [file, data] of Object.entries(manifests(version)))
    if (JSON.stringify(json(path.join(OUT, file))) !== JSON.stringify(data)) problems.push(`plugins/pstack/${file} is stale; build again`);

  const files = walk(OUT);
  const skills = files.map((f) => /^skills\/([^/]+)\/SKILL\.md$/.exec(f)?.[1]).filter(Boolean).sort();
  if (skills.join() !== KEEP.join()) problems.push(`plugins/pstack/skills holds ${skills.join(", ")}; expected ${KEEP.join(", ")}`);
  for (const f of files) {
    if (f.includes("/licenses/")) continue;
    const links = f.endsWith(".md") ? /\]\(([^)#\s]+)(?:#[^)]*)?\)/g : /\.(ts|mjs)$/.test(f) ? /(?:from|import\()\s*"(\.[^"]+)"/g : null;
    if (!links) continue;
    for (const [, to] of read(path.join(OUT, f)).matchAll(links))
      if (!/^[a-z]+:/.test(to) && !fs.existsSync(path.resolve(OUT, path.dirname(f), to))) problems.push(`plugins/pstack/${f} → ${to} is missing`);
  }

  const live = execFileSync("git", ["ls-files", "-z", "README.md", "CLAUDE.md", "runtime", "agents", "commands"], { cwd: root, encoding: "utf8" }).split("\0").filter((f) => f.endsWith(".md"));
  for (const f of live) for (const s of callers(read(path.join(root, f)))) if (!KEEP.includes(s)) problems.push(`${f} calls pstack ${s}, which scripts/pstack.mjs does not keep`);
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, checkout] = process.argv.slice(2);
  if (cmd === "build" && checkout) build(path.resolve(checkout));
  else if (cmd !== "check") throw Error("Usage: pstack.mjs build <checkout> | check");
  const problems = check();
  for (const p of problems) console.error(`  ✗ ${p}`);
  if (!problems.length) console.log(`  ✓ pstack: ${KEEP.length} skills, every link, import and caller resolves`);
  process.exit(problems.length ? 1 : 0);
}
