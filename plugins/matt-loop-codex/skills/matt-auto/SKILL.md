---
name: matt-auto
description: "Implement a confirmed spec directly in this session: build its steps in order, run each step's verify commands, then pass the completion gates the spec itself lists (verification, plus review and QA when listed). Use --spec PATH; design and user iteration belong to matt-design. --dev / --main / --pr BASE open a PR with the As-Is / To-Be change-point page. --free uses free-only OpenCode routing."
disable-model-invocation: true
---

# Matt Auto

The confirmed spec is the whole brief: what to build, in what order, how each step
is verified, and which gates end the run. Read it and build it in this session,
the way you would from a direct request. There are no tickets, no log file, no
workers and no progress board.

## Start

- Require `--spec <path>` (or an unambiguous spec path) with frontmatter
  `status: confirmed`. Otherwise say what is missing and point to `$matt-design`;
  do not interview or implement.
- Accept `matt-design: 1` and legacy `design-map: 1` specs, briefs included. Read
  all of it. A fact the spec leaves out comes from the repo.
- Note the baseline commit (`git rev-parse HEAD`). A resumed run reuses the
  baseline its stop message named and skips steps whose verify commands pass.
- With `--dev`, `--main` or `--pr <base>`, read [ship mode](references/ship.md)
  now: it prepares the PR branch. Without one of them, no PR ever.

## Build

Work through `## 구현 순서` in order; a brief is one step. For each step, build it
to its acceptance (test-first with `$tdd` when the acceptance names tests), run
its verify commands yourself, and commit task-owned changes. A failing command is
yours to fix. Say one line when a step is verified. How to build is your call.
Lookups whose path you do not need take the lookup route (`gate-route.mjs --role
lookup --host codex`). `--free` selects free-only routing on OpenCode; elsewhere
say it has no route and continue.

## When the spec turns out wrong

- **How it is built** (structure, step order, an internal decision, how a verify
  command is invoked): take the better way and keep going. Add one line under
  `## 구현 메모` at the end of the spec — what changed, why, the D-id if any —
  and commit it with that step. Touch no other section.
- **What is built** (an acceptance criterion or its expected result, the scope in `## 비목표`, an external
  interface, the meaning of stored data): stop. Show the evidence, the D-ids, and
  your recommendation, name the baseline, and return the question to `$matt-design`.

## Completion gates

After the last step, run every verify command once more on HEAD. Then run the
gates in the spec's `## 완료 조건`; a spec without that section gets verification
and one review cycle.

- **리뷰** — first pstack `no-comments` over `<baseline>..HEAD` (`$pstack:no-comments`):
  apply its accepted findings, commit, re-run the verify commands; pstack missing
  → say `no-comments: skipped` once. Then `$review-gate` over the same range:
  `unit` `matt-auto-<slug>`, `--max-cycles` the listed count (1 when none is
  listed), `writer` this session's family, the spec as fidelity reference, `deep`
  when a step is tagged `[deep]`.
- **QA** — `$qa-gate` on the acceptance criteria. When review is listed too,
  launch the QA author and the reviewer together after the `no-comments` commit,
  as two background runs, and wait for both: never end the turn while either
  runs, and a wait timeout is a checkpoint, not completion.

One cycle: fix the review's blocker and major findings and the QA failures
together, commit, re-run the verify commands, then re-run the listed gates on
that HEAD.

Done means every verify command passes on HEAD and each listed gate reports PASS
for that HEAD. A verify command still failing after three attempts, or findings
still open after the listed cycles, ends the run as a handoff with the command
or finding, its output and the baseline; never report it as done.

## Report

One short terminal report: each step with its verify result, each gate's verdict
and cycles, every `## 구현 메모` line added, and `git diff --shortstat
<baseline>..HEAD`. Name the steps that needed a retry and the confirmed review
findings. Ship mode adds what its reference lists.
