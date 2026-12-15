---
name: pair-loop
description: "Two-model loop with the models you name: one implements and tests, a different one verifies and reviews read-only, and findings go back to the implementer until the review passes or the cycles run out. Any model a local CLI can run (claude, codex, grok, opencode, gemini), e.g. `pair-loop \"<task>\" --impl codex:gpt-6.2-sol@high --review claude:opus`. Use when the user wants the implementing model and the reviewing model split, or names the models for either role. For the built-in Claude/Codex routing use review-gate or matt-auto instead."
---

# pair-loop

Two roles, two models, one loop. The **implementer** writes code and tests. The
**reviewer** never edits: it checks the diff and the verification output, checks that
the change is no larger than it has to be, and reports findings. You, the session, coordinate: you run the verify commands, commit, and carry
files between the two. The state, the PASS/CONTINUE/STOP decision and the gate are
`$review-gate`'s (`.review/<unit>/`, `rounds.mjs`, `verdict.mjs`); only the model choice
differs: here the user names both models and `gate-route.mjs` is not used.

`<pair-loop>` is this file's directory, `<review-gate>` is `../review-gate`.

## Inputs

- The task: text, or `--spec <path>` (the spec is then the reviewer's fidelity reference).
- `--impl <agent>` and `--review <agent>`, each `session` or `<cli>:<model>[@<effort>]`
  with cli `claude | codex | grok | opencode | gemini`. OpenCode models are
  `provider/model`, which reaches any provider it is configured for. A role left out is
  `session`: you do that role yourself, in this conversation. Neither given → stop with
  the usage line; do not pick models.
- `--verify "<command>"` (repeatable). None given → the spec's verify commands, else the
  repository's own test command; say which you took.
- `--cycles N` — fix cycles, default 3.

## Start

1. `node <pair-loop>/scripts/agent-line.mjs check --impl <agent> --review <agent>`. It
   refuses one model in both roles. Print the pair in one line.
2. Require a clean working tree and note `base` (`git rev-parse HEAD`). `unit` is
   `pair-<slug>`; create `.review/<unit>/` and keep `.review/` out of git through
   `.git/info/exclude`.
3. A named CLI that is not on PATH stops the run here with its name. Never substitute
   another model for a role.

## Loop (round n, from 1)

1. **Implement.** Fill [the implementer prompt](references/prompts.md) into
   `.review/<unit>/impl-<n>.txt`: the task in round 1, the open findings and any failing
   verify output afterwards. Get the line with
   `agent-line.mjs line --role impl --agent <agent> --prompt <file> --out .review/<unit>/impl-<n>.log`
   and run its `command` from the repository root. An implementer that is `session`
   does the same work here instead. The implementer does not commit.
2. **Verify.** Run every verify command yourself and save the output to
   `.review/<unit>/verify-<n>.log`. A failure goes back to step 1 with that output; three
   failed attempts in one round end the run as a handoff. On success commit the task's
   changes by path, leaving out files a tool or hook dropped in the tree.
3. **Review.** Copy the rules with
   `node <review-gate>/scripts/rules.mjs <base> .review/<unit>/rules`. Fill
   [the reviewer prompt](references/prompts.md) into `review-<n>.txt` and append the
   material itself: the output of `git diff <base>...HEAD` under its `--shortstat` line,
   then `verify-<n>.log`. The reviewer's size check (axis `size`) returns code that can
   be smaller to the implementer like any other finding. A
   reviewer that cannot open a file invents its content, so the diff and the log
   travel inside the prompt, never as paths. Then
   `agent-line.mjs line --role review --agent <agent> --prompt <file> --out .review/<unit>/review-<n>.raw --schema <review-gate>/schemas/round.schema.json`
   and run it. Normalise the answer:
   `agent-line.mjs wrap --agent <agent> review-<n>.raw review-<n>.json`. A wrap failure
   gets one re-run with the error appended, then the run stops as `ERROR` with both
   outputs kept. A reviewer that is `session` reads the same files and writes
   `review-<n>.json` in the same shape, with its own family as `reviewer.family`.
   Then `node <review-gate>/scripts/rounds.mjs merge .review/<unit> <n> .review/<unit>/review-<n>.json`.
4. **Decide.** `node <review-gate>/scripts/rounds.mjs decide .review/<unit> --writer <implementer cli, or this session's family> --max-cycles <N>`
   prints `review-gate: PASS | CONTINUE | STOP`.
   - `PASS` → report. Minor findings are listed, not fixed.
   - `STOP` → hand off with the open findings and the reasons. Never report it as done.
   - `CONTINUE` → write `triage-<n>.json` (`$review-gate` step 4 shape): every blocker
     and major is `fix`, except one the implementer's report rejected with a reason
     that holds against the code, which is `reject` with that reason. Go to step 1
     with `n + 1`.

The run is done only when
`node <review-gate>/scripts/verdict.mjs .review/<unit>` prints `review-gate: PASS`: the
verdict is bound to HEAD, so a commit after the last review makes it stale.

## Report

The pair (role, cli, model, effort), rounds used, each round's verify result,
blocker/major count and `--shortstat` (so the size trend shows), the open and minor
findings with file:line, and `git diff --shortstat <base>..HEAD`.

## Red flags

- Editing code yourself when the implementer is a named model, or letting the reviewer
  write anything but its answer.
- Swapping a model, or filling a missing role with the session, without the user saying so.
- Passing the reviewer your summary of the change, or paths to the diff and the verify
  log, instead of their text.
- Reading a CLI's terminal screen instead of its output file.
- One more cycle after `STOP` to "get it to pass".
