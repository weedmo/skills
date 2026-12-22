---
name: fix-anything
description: "Fix loop for a bug, a regression, or a codebase-improvement candidate: reproduce it with one command, prove the root cause, lay out 2–4 fix options with the most realistic one recommended, and after the pick fix test-first, run the tests, make the mistake class impossible with pstack correct, clean comments with pstack no-comments, and review with $review-gate. Use when something is broken, failing, flaky or slow and must be fixed. --improve looks for architectural friction instead and applies the picked candidate the same way."
background: false
---

# Fix Anything

A fix is done when the symptom is gone **and** the repo can no longer accept the
mistake that caused it. This session writes every change; a reviewer from the
other model family only reads.

## Modes

| Mode | Starts from | The problem |
|---|---|---|
| default | a bug report, failing test, error, flaky or slow path | the user's exact symptom |
| `--improve` | [references/improve.md](references/improve.md); the candidate the user picks | the friction that candidate names (a shallow module, a leaked seam, a rule kept in two places) |

`--auto` adopts the recommended option without asking (step 3).

## Steps

Record `<base>` = `git rev-parse HEAD` before step 1.

1. **Reproduce.** Before any theory, get one command that you have run and seen go red
   on the user's exact symptom, not on a nearby failure. Make it deterministic, fast
   and runnable without a person, then cut inputs, config and steps until everything
   left is needed for the red. A flaky bug: raise its rate (repeat, stress, narrow the
   timing) until it can be debugged. A slow path: a baseline measurement, then bisect.
   - No command possible → stop (`--improve`: go on with the candidate's evidence), list what you tried, and ask for access, a captured
     artifact, or leave to add instrumentation. Never hypothesise without one.
   - Show commands and output with secrets replaced by `<REDACTED>`.
   - A wrong sequence of states (a lifecycle, retries, a race, interacting modes): model
     it with pstack `statechart`, give its bug path, and replay that path as the command.
2. **Root cause.** Write 3–5 ranked hypotheses, each with the prediction that would
   refute it, and show them without waiting. Test one variable at a time; tag temporary
   logs with one unique prefix and remove them by it. Name the cause with evidence
   (file:line, the assertion that flips). The symptom site is not the cause until the
   command shows it.
3. **Options.** 2–4 fixes of the cause. One table: option · what changes · risk ·
   cost · how a recurrence is blocked (architecture / type / lint / test) ·
   verdict. Mark one **recommended**: it removes the cause, has the smallest
   blast radius, follows the codebase's existing patterns, and is verifiable with
   the red command. A guard at the symptom site (a null check at the crash, a
   retry around a race) is never an option on its own.
   - Interactive: show the table and ask the user to pick (Claude Code:
     `AskUserQuestion`, recommended first; Codex: a numbered question). Wait.
   - `--auto`: adopt the recommended option and log `option: <name> — <reason>`.
   - An option that changes an external interface or data meaning, or that splits
     into several deliverables → hand off to `$design` with the cause and the
     table; stop here.
4. **Fix and test.** The red command first becomes a regression test that fails, placed
   where the real call pattern is exercised, with expected values that do not come from
   the code under test. Then the chosen option turns it green, and the original,
   un-minimised scenario too. No such place for a test → that is a finding; report it.
   Run the project's full test, lint and build commands. A failure is yours to fix, at
   most twice more; then stop with the failing command and its output.
5. **Make it impossible: pstack `correct`.** Scope it to this mistake class: the
   cause from step 2 plus the same pattern elsewhere in the touched area. Take
   the highest level that works — architecture, then types, then a lint or CI
   check whose error names the fix, then a test, docs last. **Prove it**: run the
   new check against the pre-fix code (a scratch worktree at `<base>`) and show
   it red, then green on HEAD. Add the rule and its enforcer to the instruction
   file's rule table as `correct` says.
6. **Comments: pstack `no-comments`** over `<base>..HEAD` and the working tree.
   Act on accepted findings. A constraint encoding needs the user's approval;
   under `--auto` report it open. Re-run step 4's commands after its edits.
7. **Review.** Commit every change from steps 4–6 first (the gate reviews commits,
   not the working tree). Then `$review-gate` over `<base>..HEAD`, one cycle, `writer` = this
   session's family. Fix blocker and major findings here, then re-run step 4's
   commands.
8. **Report** (Korean, short): symptom · red command, red before and green after ·
   cause · options, the pick and why · fix commits · `correct`: class, level,
   why a higher level did not work, the check and its red proof · `no-comments`:
   deletions and holds · review verdict. Ship (repository PR policy, with a `$teach-me`
   As-Is / To-Be page) only when asked.

## pstack

Claude Code calls `/pstack:correct`, `/pstack:no-comments`, `/pstack:statechart`;
Codex calls `$pstack:<name>`. Not installed → say `pstack missing` once (the weed-harness
SessionStart hook installs it on the next start). Step 5 then still follows its level order and red
proof by hand; step 6 is skipped and reported as skipped. Never claim a pstack
pass that did not run.
