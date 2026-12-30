---
name: rsi-loop
description: "Give it a goal or a problem in plain words; it fixes a measurement and closes the gap through adaptive experiments. The current session finds the next problem to solve after each result, hands it with a goal to an agent that chooses the solution, has another agent test it independently, and keeps verified gains. Recommends a budget at startup, default 10 rounds."
argument-hint: '"<goal or problem>" [N] [--parallel N] | init [N] [--spec <path>] | run [--parallel N] [--pr <base> | --no-pr] | status | resume'
---

# RSI-loop

The session owns the goal, hypotheses, decisions and memory. A round tests one hypothesis, a problem and its suspected cause, against a fixed metric and correctness guard. The experimenter gets the problem and the goal and decides how to solve it. A design spec can seed the search. Its proposed experiments never limit the search space within the agreed scope.

Use `$loop-report` for the live board. `<board>` means `<loop-report's dir>/views/rsi-loop`. Read the relevant sections of its `reference.md` for templates and prompts.

## Step 0: Paths

`PROJECT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)`; `LOOP_DIR=$PROJECT_ROOT/.rsi-loop`. Under it: `PROGRAM_FILE=program.md`, `RESULTS_FILE=results.tsv`, `STATE_FILE=state.json`, `HYP_DIR=hypotheses/`, `WORKTREE_DIR=worktrees/`, `LESSONS_DIR=lessons/`, `LOGS_DIR=logs/`, `RETRO_DIR=retrospectives/`, `REPORT_DIR=report/` (rsi-loop.data.json / rsi-loop.html). Full tree: `<board>/reference.md` § File structure.

## Step 1: Parse Subcommand

Accept `--parallel N` on direct goals and run (1–4, default 2). Each independent hypothesis costs one round even when run concurrently.

- A free-text goal or problem → follow [references/init.md](references/init.md), then [references/run.md](references/run.md) automatically. Example: `/rsi-loop "Reduce p95 below 120 ms" 15`. Only parse a trailing count after a quoted goal, preserving numbers inside goals.
- No args or `init [N] [--spec <path>]` → [references/init.md](references/init.md) only. Require a confirmed spec when supplied.
- `run` → Step 3: read [references/run.md](references/run.md) and follow it. `--pr <base>` / `--no-pr` override program.md for this run only.
- `status` → Step 4 below. `resume` → Step 5 in [references/run.md](references/run.md).

## Step 4: Status (`/rsi-loop status`)

Read `state.json`, `results.tsv`, and `hypotheses/*.json`; display the block from `<board>/reference.md` § Status (branch and PR base, best vs baseline, experiment tally, kept commits, running, latest lesson, session, rate, the PR URL once opened, and the last published board URL from `state.json` `board_url`).
