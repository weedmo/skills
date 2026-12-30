# rsi-loop init

Read for `/rsi-loop init` after SKILL.md's Steps 0–1. Step numbers match SKILL.md; Step 3 lives in [run.md](run.md).

## Step 2: Init (`/rsi-loop init [N]`)

### 2A: Reconnaissance (no questions yet)

Scan the repo before asking anything: language and build system, test command, existing benchmark, eval, training or profiling scripts, where the number is produced (hot paths for speed, prompts and configs for a score, hyperparameters for training), and how many modules the target spans. Use these facts to propose defaults in the interview and to recommend a budget in 2C. With `--spec`, read the spec's `## 큰 틀` and `## 구조` alongside.

### 2B: Establish the goal and evaluation

Use the supplied goal or problem, repository evidence and any confirmed spec (metric block and constraints) to fill `<board>/reference.md` § Interview fields. Ask only for missing decisions, one at a time. State the problem (what is wrong today, with evidence from the repository) and the goal (what should be true instead), then translate the goal into a fixed metric command, direction, guard and numeric target where specified. When no command prints the number, propose a small script in `.rsi-loop/`, called by absolute path and fixed before the baseline. If no number can stand for the goal, say so and point to `$pair-loop`. For open-ended improvement leave the target null. Preserve scope, forbidden zones and immutable constraints. Direct goals default to local work (`pr_base: none`). Never overwrite an interrupted run. Archive completed run records before reinitializing.

### 2C: Recommend a budget before starting

Show a recommended round count with a concrete reason, the effective limit and estimated time if known, including for confirmed specs. Recommend 5 for a narrow change or costly evaluation, 10 for typical module work, 15 for cheap experiments across several plausible bottlenecks. Account for user time limits. The recommendation is advisory. Use explicit N (0 means unlimited), otherwise **10**. Reject negative or fractional counts. Persist the effective limit and keep it on resume.

### 2D: Generate `program.md`

Template: `<board>/reference.md` § program.md (Target, Metric, Guard, Worktree, Constraints, Budget — including `experiment_minutes` and `pr_base` — Models, Plateau — `consecutive_discard_threshold: 5`, `window: 8` — Strategy Hints); fill every field from 2B/2C. With `--spec`, set the template's `spec` line to the path and put the spec's `## 큰 틀` and `## 결정` table under Strategy Hints. Create `results.tsv` with the header in `<board>/reference.md` § results.tsv, the directories from Step 0, and exclude `.rsi-loop/` via local git excludes if needed.

### 2E: Approval

Present `program.md` (including the goal, recommendation and effective limit) for approval (Claude Code: `AskUserQuestion`): **[Approve and save] [Edit and regenerate] [Start over]**. For a direct goal with clear evaluation and scope, show the summary and proceed to run. With `--spec`, skip the question — the confirmed spec is the approval; show the same summary in one line and continue.
