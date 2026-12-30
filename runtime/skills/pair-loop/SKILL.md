---
name: pair-loop
description: "Goal-driven two-model loop: the model you name implements, and this session is always the reviewer, verifying by running the real thing. It hands over a problem and a goal, not a to-do list, and loops implement → verify → review until every goal is met and no blocker/major finding is open, at most 10 rounds. Usage: `pair-loop \"<task>\" --impl codex:gpt-6.2-sol@high` (or `--spec <path>`). Use when the user wants work done by another model and checked by this one."
---

# pair-loop

The **implementer** is the model the user names; it decides how to solve the problem and
writes the code and tests. The **reviewer** is you, this session: you run the result for
real, review the diff, and hand back what is wrong as a problem and a goal. You never
edit the code.

`<pair-loop>` is this file's directory, `<review-gate>` is `../review-gate`.

## Inputs

- The task: text, or `--spec <path>`.
- `--impl <cli>:<model>[@<effort>]`, cli `claude | codex`. Missing → stop with the usage
  line.
- `--verify "<command>"` (repeatable). None → the spec's, else the repository's own test
  command; say which.
- `--max N` — rounds, default 10.

## Start

1. `node <pair-loop>/scripts/agent-line.mjs --impl <agent> --check`. A failure stops the
   run: show the user its message.
2. Require a clean working tree and note `base` (`git rev-parse HEAD`). `unit` is
   `pair-<slug>`; create `.review/<unit>/` and keep `.review/` out of git through
   `.git/info/exclude`.
3. **Write the brief** to `.review/<unit>/goal.md`, from the task or the spec, in
   [the brief's shape](references/prompts.md): problem, goals `G1…Gn`, given
   constraints (the verify commands pass). No steps or design of your own.
4. **Plan the checks** in `.review/<unit>/checks.md`, which stays with you: how you will
   see each `G` through the real entry point (CLI, endpoint, page, library call), never
   on production. A check demands only what the brief says. Run them and the verify
   commands on `base` and put what fails in **Problem**. If one cannot run here, tell the
   user the closest one you will use. Show both and go on.

## Loop (round n, from 1, at most `--max`)

1. **Hand over.** Fill the implementer prompt (same file) into
   `.review/<unit>/impl-<n>.txt`: the brief, and from round 2 the open problems. Run the
   `command` that
   `agent-line.mjs --impl <agent> --prompt <file> --out .review/<unit>/impl-<n>.log`
   prints from the repository root, and wait. The implementer does not commit.
2. **Commit.** Commit the task's changes by path, leaving out files a tool or hook
   dropped in. No change at all → the round's finding is "nothing changed".
3. **Verify for real.** Run every check, then what a user would hit next: a bad input, an
   edge, a neighbouring feature. Passing tests alone do not meet a goal; reading the diff
   does only when nothing can run (docs, names). Save commands and output to
   `.review/<unit>/verify-<n>.log`.
4. **Review.** Copy the rules with
   `node <review-gate>/scripts/rules.mjs <base> .review/<unit>/rules`, then read
   `git diff <base>...HEAD`, the files it touches, and the rules. Report:
   - every unmet goal or failing verify command: axis `spec`, `blocker`, claim
     `<G or command> fails`, evidence the command and output, `file` the entry point;
   - tests that would still pass with the required behaviour broken (`spec`, `major`);
   - bugs, edge cases, security holes (`correctness` / `security`);
   - code that can be smaller with every test still passing (`size`): unused code,
     logic written twice, an option or abstraction with one or no user; `major` above a
     few lines;
   - broken documented repository rules (`standards`).
   Severity: blocker = wrong result, data loss, security hole, unmet goal; major = likely
   bug or missing behaviour; minor = everything else, and faults `base` already had
   that no goal covers. Reuse a returning finding's id. Write
   `.review/<unit>/review-<n>.json` as
   `{"reviewer": {"family": "<your family>", "model": "<your model>"}, "findings": [{"id", "file", "line", "axis", "severity", "claim", "evidence"}]}`, then
   `node <review-gate>/scripts/rounds.mjs merge .review/<unit> <n> .review/<unit>/review-<n>.json`.
5. **Decide.** `node <review-gate>/scripts/rounds.mjs decide .review/<unit> --writer <impl cli> --max-cycles <max - 1>`
   prints `review-gate: PASS | CONTINUE | STOP`.
   - `PASS` → every goal is met and nothing blocking is open: report.
   - `CONTINUE` → write `triage-<n>.json` (`{"round": n, "decisions": [{"id", "severity", "decision": "fix" | "reject", "reason"}]}`):
     every blocker/major is `fix`, unless the implementer's `REJECT` holds, then `reject`
     with it. Go to step 1 with `n + 1`, handing
     over each `fix` as a problem: what happens, how you saw it, what should be true
     instead; findings with one cause share one.
   - `STOP` → rounds used up, or a finding came back twice after fixes. Hand off with the
     open findings and why, never as done.

Done only when `node <review-gate>/scripts/verdict.mjs .review/<unit>` prints
`review-gate: PASS`: the verdict is bound to HEAD.

## Report

Each goal with how you ran it and what you saw, the implementer (cli, model, effort),
rounds used, per round the unmet goals, blocker/major count and `--shortstat`, the minor
findings with file:line, and `git diff --shortstat <base>..HEAD`.

## Red flags

- Dictating the fix.
- Weakening a goal or check without the user.
- Picking or swapping the implementer model yourself.
- Taking "tests pass" as proof: run the behaviour.
- One more round after `STOP`.
