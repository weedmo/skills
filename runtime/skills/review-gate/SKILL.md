---
name: review-gate
description: "Cross-model review node: one reviewer from the other model family (Codex for Claude-written code, Claude for Codex-written code) reviews a diff read-only, the writer triages and fixes, the reviewer re-checks, at most N cycles. The verdict is a file bound to the reviewed commit. Used by fix-anything and auto-loop; also runs standalone as `review-gate <base> [--spec PATH] [--cycles N] [--model <model>]` for any branch."
---

# review-gate

A review loop with a fixed shape: **the writer never reviews its own work**. The
reviewer is the other family's CLI (Codex reviews Claude-written code, Claude reviews
Codex-written code); when that CLI is not installed, a fresh-context reviewer of the
same family runs instead and the report says so. The model is the one the user named,
else the CLI's default. The reviewer only comments; the writer fixes. Every handoff is
a JSON file under `.review/<unit>/`, and the result counts only for the commit it reviewed.

## Inputs

- `base` — the fixed point; the range is `git diff <base>...HEAD`. Resolve it with
  `git rev-parse` and stop on an empty diff.
- `unit` — a short slug (`fix-<slug>`, `auto-loop-<slug>`, or the branch name standalone).
- `writer` — `claude` or `codex`, the family that wrote the range. Standalone: the current session's family.
- `spec` — optional fidelity reference.
- `max_cycles` — default 2.

Keep `.review/` out of git with `.git/info/exclude`, never the user's `.gitignore`.

## Loop

1. **Review round n** — first take the rules from the base, never the working tree:
   `node <review-gate>/scripts/rules.mjs <base> .review/<unit>/rules` copies `REVIEW.md`,
   `AGENTS.md`, `CLAUDE.md`, `CODING_STANDARDS.md` and `CONTRIBUTING.md` from the root and
   every ancestor directory of a changed file, as they are at `<base>`. A rule file the
   diff changes binds from the next review on; it is reviewed here as code. Then run the
   reviewer with [the reviewer prompt](references/reviewer-prompt.md) and merge its output:
   `node <review-gate>/scripts/rounds.mjs merge .review/<unit> <n> <output>`.
2. **Decide** — `node <review-gate>/scripts/rounds.mjs decide .review/<unit> --writer <w> --max-cycles <N>`
   writes `verdict.json` for HEAD and prints `review-gate: PASS | CONTINUE | STOP`.
   - `PASS` → done. Minor findings are listed in the report, never block, and are not
     fixed in this loop unless the fix is one line inside a file the unit already changed.
   - `STOP` → hand off with the open findings and the reasons (cycles exhausted, or a
     finding returning after fixes). Never mark the unit done.
   - `CONTINUE` → step 3.
3. **Triage and fix** — the writer (the coordinator, not the reviewer) writes
   `.review/<unit>/triage-<n>.json`: `{"round": n, "decisions": [{"id", "severity", "decision": "fix" | "reject", "reason"}]}`.
   Fix blocker/major findings that hold against the spec and the code; reject one only
   with a concrete reason. Minor findings stay in the report.
   Fix, commit, re-run the unit's verification commands, and go to step 1 with `n + 1`.

## Gate

`node <review-gate>/scripts/verdict.mjs .review/<unit>` prints `review-gate: PASS` only
when `verdict.json` is `PASS` **and** `reviewed_sha` is the current HEAD, so any commit
after the review makes it stale until review-gate runs again.

## Report data

Add one `review.passes` entry per round: `{"id": "rg<n>", "name": "교차 리뷰 <n>", "status",
"findings": <blocker+major>, "reviewer": "<family:model/effort>", "cross_model", "note": "<reasons>"}`.
Standalone, print the verdict line, the reviewers, and the open
and minor findings with file:line.

## Red flags

- The writer's own family reviewing while the other family's CLI is installed.
- Letting the reviewer edit code, or fixing every minor finding to "get a clean review".
- Reading a reviewer's terminal screen instead of its output file.
- Handing the reviewer rule files from the working tree: the change under review would
  set its own rules.
- One more cycle after STOP to "get it to pass".
- Treating `CONTINUE` or a delegate's "fixed" as the gate passing; only `verdict.mjs` decides.
