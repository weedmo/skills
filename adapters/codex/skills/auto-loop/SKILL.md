---
name: auto-loop
description: "Hypothesis-driven parallel improvement loop for any number a command can measure: code speed or size, an eval or benchmark score, a training metric, an autoresearch-style experiment against a fixed evaluation. A strategist on the expensive tier proposes falsifiable hypotheses with pre-committed if_confirmed / if_refuted actions; experimenters routed by difficulty implement them concurrently in git worktrees; the coordinator measures serially, keeps by arithmetic, and feeds every result back to the strategist so the frontier is revised as results arrive. Kept changes land as one squash commit each on an experiment branch in its own worktree — the user's checkout never moves — and the run ends by opening a PR of the kept changes (never merged). Subcommands: init [N] [--spec <path>], run [--parallel N] [--pr <base> | --no-pr], status, resume."
argument-hint: "<subcommand: init|run|status|resume> [max experiments] [--spec <path>] [--parallel N] [--pr <base> | --no-pr]"
---

Read [the shared guide](../../../../runtime/guide.md), then follow
[the auto-loop procedure](../../../../runtime/skills/auto-loop/SKILL.md) with the original arguments.
Resolve its relative links from the procedure's own directory.
