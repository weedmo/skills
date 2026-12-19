---
name: pair-loop
description: "Goal-driven two-model loop: the model you name implements and tests, and this session is always the reviewer. The session first writes the goal as checks, then loops implement → verify → review until every goal check passes and no blocker/major finding is open, at most 10 rounds. Usage: `pair-loop \"<task>\" --impl codex:gpt-6.2-sol@high` (or `--spec <path>`). Use when the user wants work done by another model and checked by this one."
---

# pair-loop

Two roles. The **implementer** is the model the user names; it writes code and tests.
The **reviewer** is you, this session: you never edit the code. You set the goal, run
the checks, review the diff, and send findings back until the goal is met.

`<pair-loop>` is this file's directory, `<review-gate>` is `../review-gate`.

## Inputs

- The task: text, or `--spec <path>`.
- `--impl <cli>:<model>[@<effort>]`, cli `claude | codex`. Missing → stop with the usage
  line; never pick a model.
- `--verify "<command>"` (repeatable). None → the spec's verify commands, else the
  repository's own test command; say which you took.
- `--max N` — rounds, default 10.

## Start

1. `node <pair-loop>/scripts/agent-line.mjs --impl <agent> --prompt /dev/null --out /dev/null`
   checks the agent. A CLI not on PATH stops the run with its name.
2. Require a clean working tree and note `base` (`git rev-parse HEAD`). `unit` is
   `pair-<slug>`; create `.review/<unit>/` and keep `.review/` out of git through
   `.git/info/exclude`.
3. **Write the goal** to `.review/<unit>/goal.md`: numbered checks `G1…Gn`, each either a
   command with its expected result or a statement you can confirm from the diff
   ("`GET /users?page=2` returns the second page"). Take them from the task or the spec's
   acceptance criteria; add the verify commands as checks. A goal you cannot check is
   not a goal: rewrite it until it is. Show the goal to the user in one block and go on.

## Loop (round n, from 1, at most `--max`)

1. **Implement.** Fill [the implementer prompt](references/prompts.md) into
   `.review/<unit>/impl-<n>.txt`: the task and goal in round 1, the open findings
   afterwards. Get the line with
   `agent-line.mjs --impl <agent> --prompt <file> --out .review/<unit>/impl-<n>.log`,
   run its `command` from the repository root, and wait for it. The implementer does
   not commit.
2. **Commit.** Commit the task's changes by path, leaving out files a tool or hook
   dropped in the tree. No change at all → the round's finding is "nothing changed".
3. **Check the goal.** Run every command check yourself and save the output to
   `.review/<unit>/verify-<n>.log`. Confirm every statement check against the diff.
4. **Review.** Copy the rules with
   `node <review-gate>/scripts/rules.mjs <base> .review/<unit>/rules`, then read
   `git diff <base>...HEAD`, the files it touches, and the rules. Report:
   - every goal check that fails, as axis `spec`, severity `blocker`, claim `G<k> fails`,
     evidence the output or line that shows it;
   - tests that would still pass with the required behaviour broken (`spec`, `major`);
   - bugs, edge cases, security holes (`correctness` / `security`);
   - code that can be smaller with every test still passing (`size`): code nothing uses,
     logic written twice, an option or abstraction with one or no user. Name the lines
     or show the smaller form; `major` when it removes more than a few lines;
   - broken documented repository rules (`standards`).
   Severity: blocker = wrong result, data loss, security hole, unmet goal; major = likely
   bug or missing behaviour; minor = everything else. Reuse a finding's id when it
   returns. Write `.review/<unit>/review-<n>.json` as
   `{"reviewer": {"family": "<your family>", "model": "<your model>"}, "findings": [{"id", "file", "line", "axis", "severity", "claim", "evidence"}]}`, then
   `node <review-gate>/scripts/rounds.mjs merge .review/<unit> <n> .review/<unit>/review-<n>.json`.
5. **Decide.** `node <review-gate>/scripts/rounds.mjs decide .review/<unit> --writer <impl cli> --max-cycles <max - 1>`
   prints `review-gate: PASS | CONTINUE | STOP`.
   - `PASS` → every goal check passes and nothing blocking is open: report.
   - `CONTINUE` → write `triage-<n>.json` (`{"round": n, "decisions": [{"id", "severity", "decision": "fix" | "reject", "reason"}]}`):
     every blocker/major is `fix`, unless the implementer's `REJECT` holds against the
     code, then `reject` with that reason. Go to step 1 with `n + 1`.
   - `STOP` → rounds used up, or a finding came back twice after fixes. Hand off with the
     open findings and why. Never report it as done.

Done only when `node <review-gate>/scripts/verdict.mjs .review/<unit>` prints
`review-gate: PASS`: the verdict is bound to HEAD.

## Report

The goal with each check's final state, the implementer (cli, model, effort), rounds
used, per round the failing checks, blocker/major count and `--shortstat`, the minor
findings with file:line, and `git diff --shortstat <base>..HEAD`.

## Red flags

- Editing the code yourself. Every change goes through the implementer.
- Weakening or dropping a goal check to reach PASS. Change the goal only with the user.
- Swapping the implementer model without the user saying so.
- Trusting the implementer's "tests pass": you run the checks.
- One more round after `STOP`.
