# autocode init

Read for `/autocode init` after SKILL.md's Steps 0–1. Step numbers match SKILL.md; Step 3 lives in [run.md](run.md).

## Step 2: Init (`/autocode init [N]`)

### 2A: Reconnaissance (no questions yet)

Scan the repo before asking anything: language and build system, test command, existing benchmark or profiling scripts, hot-path candidates (large functions, loops over collections, I/O in request paths), and how many modules the target spans. Use these facts to propose defaults in the interview and to classify difficulty in 2C. With `--spec`, read the spec's `## 큰 틀` and `## 확정 구조` alongside.

### 2B: Interview (one question at a time, dynamic follow-ups)

Without `--spec`, first suggest planning in `$matt-design` in its own session (`kind: optimize` or `research`); this interview is the fallback.

Reuse user and reconnaissance answers. Ask only unresolved choices affecting the outcome, using Codex's available clarification tool (e.g. `request_user_input_async`) or chat; `AskUserQuestion` requires a platform exposing it. Continue independent work while required answers are pending. Fields and defaults: `target_files`, `metric_name`, `metric_command` (last line: one number), `metric_direction` (lower), `guard_command` (detected tests), `worktree_setup`, `scope` (module), `forbidden_zones`, `max_experiments` (N or 20), `performance_target`, `parallel` (1–4, default 2), `pr_base` (current branch; `none` disables PR). Wording, spec keys, and follow-ups are in `<board>/reference.md` § Interview fields.

With `--spec` skip the interview: the design discussion and user confirmation were it; the `metric` block fills its keys (§ Interview fields), the rest and the follow-ups take recon or defaults; nothing is asked.

### 2C: Difficulty classification (strategist tier)

Classify the problem from the recon and the answers, and show the classification in the approval step so the user can override it:

- **standard** → strategist on the Deep route (`strategist`).
- **hard** → on Codex, the `strategist-max` role from the start; on Claude Code and OpenCode the Deep `strategist` with `escalated = true` recorded at init (Deep is their ceiling). Either way the escalation budget (3E) is spent.

Classify **hard** when any of: scope is system-wide; the target spans more than three modules; the metric is already within a known bound (prior optimization attempts plateaued); concurrency, distributed state, or numerical stability is involved; or the user says it is hard. Otherwise **standard**. With `--spec`, the reach of its 확정 구조 is evidence.

### 2D: Generate `program.md`

Template: `<board>/reference.md` § program.md (Target, Metric, Guard, Worktree, Constraints, Budget — including `experiment_minutes` and `pr_base` — Routing, Plateau — `consecutive_discard_threshold: 5`, `window: 8`, `unlazy_gates` — Strategy Hints); fill every field from 2B/2C. With `--spec`, set the template's `spec` line to the path and put the spec's `## 큰 틀` and `## 결정` table under Strategy Hints. Create `results.tsv` with the header in `<board>/reference.md` § results.tsv, the directories from Step 0, and add `.autocode/` to `.gitignore` as part of the requested initialization (preserve existing entries; worktrees live under it and must never be committed).

### 2E: Runnable completion gates (unlazy, optional)

Follow `$loop-gates`: locate unlazy once; if missing, ask once whether to install it (`npx skills add Leonxlnx/unlazy -g`), on decline set `unlazy_gates: false` and continue. If present, write `$AUTOCODE_DIR/GATES.md` with one gate per script under `$AUTOCODE_DIR/verify/` (portable Node, no dependencies):

- `verify-guard.mjs` — runs the guard inside `.autocode/worktrees/best`; prints `autocode gate passed: guard` on exit 0.
- `verify-metric.mjs` — re-runs the metric inside `.autocode/worktrees/best` and asserts it is at least as good as `best_metric` in `state.json` within the noise band; prints `autocode gate passed: metric`. It re-measures; it never trusts the recorded number.
- `verify-target.mjs` — only with `performance_target`; re-measures and asserts the target is met; prints `autocode gate passed: target`.

Scripts read thresholds from `program.md` / `state.json`, so `CHECK:` lines never change and one approval keeps the loop autonomous. Read every check and approve the coordinator-authored ledger once (`gate-check.mjs --approve`) as specified by `$loop-gates`, provided its commands stay within the user's authorized scope. New external or destructive actions still require authorization. The coordinator re-verifies it at termination (3F); the retry bound, the handoff on unmet gates, and the hc boundaries are loop-gates'. Do not install unlazy's Stop hook.

### 2F: Approval

Present `program.md` with difficulty, tier, scope, budget, and PR destination. Reuse prior approval covering these choices (a confirmed `--spec` is prior approval); otherwise request it through the platform's permitted approval flow, not a clarification-only tool. Silence is not approval; initialization alone does not authorize a run.
