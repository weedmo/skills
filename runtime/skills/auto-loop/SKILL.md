---
name: auto-loop
description: "Hypothesis-driven parallel improvement loop for any number a command can measure: code speed or size, an eval or benchmark score, a training metric, an autoresearch-style experiment against a fixed evaluation. A strategist on the expensive tier proposes falsifiable hypotheses with pre-committed if_confirmed / if_refuted actions; experimenters routed by difficulty implement them concurrently in git worktrees; the coordinator measures serially, keeps by arithmetic, and feeds every result back to the strategist so the frontier is revised as results arrive. Kept changes land as one squash commit each on an experiment branch in its own worktree — the user's checkout never moves — and the run ends by opening a PR of the kept changes (never merged). Subcommands: init [N] [--spec <path>], run [--parallel N] [--pr <base> | --no-pr], status, resume."
argument-hint: "<subcommand: init|run|status|resume> [max experiments] [--spec <path>] [--parallel N] [--pr <base> | --no-pr]"
---

# Auto-loop — Hypothesis-Driven Parallel Improvement

Autonomous loop that improves one measurable number as fast as possible per wall-clock hour. Anything that changes files in a git repository and has a command printing the number fits: a benchmark (latency, bundle size), an eval or test score for a prompt or a model config, a training run's validation metric, a research question with a fixed evaluation and budget. An *experiment* is one change to the target files; the *metric* decides keep or discard. Three ideas make it fast:

1. **Hypotheses, not experiments.** The strategist emits falsifiable claims, each carrying the experiment that tests it, the files it touches, a difficulty tier, and what to do next in either outcome. Replanning after a result is a delta to the frontier, never a fresh plan.
2. **Parallel where safe, serial where not.** Hypotheses with disjoint `touches` run concurrently, each in its own worktree. Measurement is a serial critical section because concurrent benchmarks contaminate each other.
3. **Route by difficulty.** The strategist runs on the expensive tier; each experimenter on the cheapest tier its hypothesis needs. Keep/discard, scheduling, and merging are arithmetic — no model at all.

Inspired by [autoresearch](https://github.com/karpathy/autoresearch). The run is visible the whole time on a live **experiment board** built by the shared `$loop-report` skill, republished on every state change (run 3I), and termination is backed by runnable [unlazy](https://github.com/Leonxlnx/unlazy) gates through the shared `$loop-gates` convention (init 2E). If a shared skill is missing, say so once and continue with the fallback it names.

Templates, schemas, verbatim prompts, the board view, and its data checks live in the shared `$loop-report` skill (weed-harness) under `views/auto-loop/`; `<board>` below is that folder, `<loop-report's dir>/views/auto-loop`. Read the named section of `<board>/reference.md` only at the step that writes or sends that data.

## Subcommands

| Command | Action | User Confirmation |
|---|---|---|
| `/auto-loop init [N] [--spec <path>]` | Interview → `program.md`. N = max experiments (default 20, 0 = unlimited). `--spec` replaces the interview with a confirmed design spec | Required (interview + approval; `--spec` supplies both) |
| `/auto-loop run [--parallel N] [--pr <base> \| --no-pr]` | Run the loop until budget, target, or exhaustion; then open the PR of kept changes | None (autonomous) |
| `/auto-loop status` | Frontier, running experiments, best metric, routing tally | None |
| `/auto-loop resume` | Continue from `state.json` after interruption | None |

## Step 0: Paths

`PROJECT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)`; `LOOP_DIR=$PROJECT_ROOT/.auto-loop`. Under it: `PROGRAM_FILE=program.md`, `RESULTS_FILE=results.tsv`, `STATE_FILE=state.json`, `HYP_DIR=hypotheses/`, `WORKTREE_DIR=worktrees/`, `LESSONS_DIR=lessons/`, `LOGS_DIR=logs/`, `RETRO_DIR=retrospectives/`, `REPORT_DIR=report/` (auto-loop.data.json / auto-loop.html). Full tree: `<board>/reference.md` § File structure.

## Step 1: Parse Subcommand

- No args or `init` → Step 2: read [references/init.md](references/init.md) and follow it. Optional integer N = `max_experiments`. `--spec <path>` names a design spec: read it; frontmatter `status` other than `confirmed` → print `spec not confirmed: run /design first` and stop.
- `run` → Step 3: read [references/run.md](references/run.md) and follow it. `--parallel N` (default from program.md, max 4) and `--pr <base>` / `--no-pr` override program.md for this run only.
- `status` → Step 4 below. `resume` → Step 5 in [references/run.md](references/run.md).

## Step 4: Status (`/auto-loop status`)

Read `state.json`, `results.tsv`, and `hypotheses/*.json`; display the block from `<board>/reference.md` § Status (branch and PR base, best vs baseline, experiment tally, kept commits, running, frontier, strategist, routes used, rate, the PR URL once opened, and the last published board URL from `state.json` `board_url`).
