---
name: pair-loop
description: "Two-model loop with the models you name: one implements and tests, a different one verifies and reviews read-only, and findings go back to the implementer until the review passes or the cycles run out. Any model a local CLI can run (claude, codex, grok, opencode, gemini), e.g. `pair-loop \"<task>\" --impl codex:gpt-6.2-sol@high --review claude:opus`. Use when the user wants the implementing model and the reviewing model split, or names the models for either role. For the built-in Claude/Codex routing use review-gate or matt-auto instead."
---

Read [the shared guide](../../../../runtime/guide.md), then follow
[the pair-loop procedure](../../../../runtime/skills/pair-loop/SKILL.md) with the original arguments.
Resolve its relative links from the procedure's own directory.
