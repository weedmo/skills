---
name: pair-loop
description: "Goal-driven two-model loop: the model you name implements and tests, and this session is always the reviewer. The session first writes the goal as checks, then loops implement → verify → review until every goal check passes and no blocker/major finding is open, at most 10 rounds. Usage: `pair-loop \"<task>\" --impl codex:gpt-6.2-sol@high` (or `--spec <path>`). Use when the user wants work done by another model and checked by this one."
---

Read [the shared guide](../../../../runtime/guide.md), then follow
[the pair-loop procedure](../../../../runtime/skills/pair-loop/SKILL.md) with the original arguments.
Resolve its relative links from the procedure's own directory.
