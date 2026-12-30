# RSI-loop — reference

Templates and schemas the coordinator writes during a run. rsi-loop's `SKILL.md` names the section to read
at the point where each one is needed; nothing here changes the procedure.

## Interview fields (2B)

Use the calling skill's platform-specific question flow. Reuse answers from the user,
spec, and reconnaissance; propose defaults and ask only about unresolved choices. With a
confirmed `--spec` nothing is asked: spec keys fill their fields, the rest take the defaults.

| Field | Question | Default | `--spec` key |
|---|---|---|---|
| `target_files` | "Which file(s) or directories may experiments modify?" | — | metric.target_files |
| `metric_name` | "What number measures success? (e.g. p95_latency_ms, bundle_bytes, eval_pass_rate, val_loss)" | — | metric.name |
| `metric_command` | "Shell command that prints the metric as a single number on the last line?" | — | metric.command |
| `metric_direction` | "Lower or higher is better?" | lower | metric.direction |
| `guard_command` | "Tests/lint/typecheck that must pass before a change is measured?" | detected test cmd | metric.guard |
| `worktree_setup` | "Command to prepare a fresh checkout so guard and metric run? (deps, build)" | none | — |
| `scope` | "How far may changes go? function / module / system" | module | — |
| `forbidden_zones` | "Files or areas that must not change?" | none | metric.forbidden |
| `max_experiments` | "Maximum number of experiments? (0 = unlimited)" | N or 10 | — |
| `performance_target` | "Target metric value for early termination?" | none | metric.target |
| `parallel` | "How many experiments may run concurrently? (1–4)" | 2 | — |
| `experiment_minutes` | "Minutes one experimenter gets to implement and commit, local guard included?" | 60 | — |
| `pr_base` | "Which branch should the PR of kept changes target? (none = no PR)" | current branch | — |

Follow-ups: a directory target → "Which files inside it matter most?"; scope ≥ module → "Must public
interfaces stay compatible?"; system scope → "External systems or data formats involved?";
guard is tests only → "Add typecheck or lint to the guard?"; metric command runs > 60 s →
"Is there a shorter proxy metric for screening?" (store as `screen_command`, optional).

## program.md (2D)

~~~markdown
# RSI-loop Program
spec: {confirmed spec path|null}

## Target
- **problem**: {what is wrong today, with evidence}
- **goal**: {user goal}
- **files**: {target_files}
- **read_only_context**: {reference-only files}

## Metric
- **name**: {metric_name}
- **command**: `{metric_command}`
- **direction**: {lower|higher}
- **screen_command**: `{screen_command|null}`

## Guard
```
{guard_command}
```

## Worktree
- **setup**: `{worktree_setup|null}`

## Constraints
- **scope**: {function|module|system}
- **interface_compat**: {true|false}
- **forbidden_zones**: [{forbidden_zones}]
- **immutable_constraints**: [{from follow-ups}]

## Budget
- **max_experiments**: {N} (0 = unlimited)
- **performance_target**: {value|null}
- **parallel**: {1-4}
- **experiment_minutes**: {N} (per experiment, dispatch → result file)
- **pr_base**: {branch|none}

## Models
- **models**: {session | role=model, …} (only when the user named one)

## Plateau
- **consecutive_discard_threshold**: 5
- **window**: 8

## Strategy Hints
{user hints or extra context}
~~~

## state.json (3B)

```json
{
  "branch": "rsi-loop/p95-latency-ms",
  "base_branch": "feat/validator",
  "base_commit": "a1b2c3d",
  "pr_base": "feat/validator",
  "pr_url": null,
  "baseline": 182.4,
  "noise_band": 2.1,
  "best_metric": 182.4,
  "best_commit": "a1b2c3d",
  "experiments_done": 0,
  "max_experiments": 10,
  "parallel": 2,
  "running": [],
  "consecutive_discards": 0,
  "escalated": false,
  "terminated_reason": null
}
```

## Hypothesis (3C)

`.rsi-loop/hypotheses/H007.json`:

```json
{
  "id": "H007",
  "problem": "Validation takes 41% of request time in logs/profile-base.txt, even for repeated schemas.",
  "claim": "Per-request JSON schema compilation dominates p95.",
  "goal": "A schema already seen costs no compilation; responses unchanged.",
  "expected_delta": "-15% to -25% p95_latency_ms",
  "expected_pct": -20,
  "touches": ["src/validate.ts"],
  "depends_on": [],
  "if_confirmed": ["Check whether the response serializer (src/serialize.ts) has the same problem", "Look at memory growth with many schemas"],
  "if_refuted": ["Schema compile is off the hot path; profile the handler (new hypothesis) before more caching"],
  "priority": 2,
  "status": "pending"
}
```

`problem` and `goal` say what is wrong and what should be true, never which edit to make.
`touches` is the area (files or directories) the solution may use.

`status` moves `pending → running → measured → keep | discard | refuted | crash | conflict | interaction | cancelled`.
`refuted` means the code disproved the claim before anything was measured.
`expected_pct` is the one signed percent the session bets on (same sign convention as the
measured `delta`); `expected_delta` stays the readable range. The pair is what the prediction
score in § results.tsv compares against.

## Tester prompt (3D-2)

> Independently verify {id} in {path} at {revision and staged diff}. Check identity before
> and after. Never change source, tests or git state. Run {guard_command} first, stop on
> failure. Then run {screen and cutoff if applicable} and {metric_command} for {count}
> serial samples as requested. Save raw output in {unique log path}. Return ID, revision,
> commands, exit codes, values, duration, log path and observations. Do not fix or decide.

## Experimenter prompt (3D-1)

> Solve one problem, `{id}`, in the worktree `{path}` (branch `rsi-loop/H{id}`).
> Problem: {problem} Suspected cause: {claim} Goal: {goal} Expected: {expected_delta}.
> Tried before: {approaches and results for this problem | none}. How you solve it is up to you. You may edit only {touches}; never touch {forbidden_zones}; respect
> {immutable_constraints}. Steps: (1) read the relevant code, (2) make the smallest change that
> reaches the goal through the suspected cause; if the code shows the cause is wrong, write
> `refuted` with that evidence; if the solution lies outside your files, write `crash`, (3) run the guard
> `{guard_command}` — on failure fix and retry at most twice, (4) `git add -- {touches} && git commit -m
> "experiment(H{id}): {short}"`, (5) write `.rsi-loop/hypotheses/H{id}.result.json` in the main
> checkout with `{ "status": "implemented" | "refuted" | "crash", "commit": "<sha>",
> "approach": "<how you solved it, one line>", "summary": "<what changed>",
> "observations": "<anything the session should know>",
> "obstacle": "<only for refuted or crash: the evidence>" }`. Do **not** run the metric command; the
> independent tester measures. Do not merge, do not touch other worktrees, do not install hooks. You
> have {experiment_minutes} minutes from now; if the change cannot pass the guard by then, write
> the result file with `crash` and obstacle `out of time` instead of continuing.

## Keep commit (3D-3)

One squash commit per kept hypothesis, written by the coordinator inside `worktrees/best`:

```
keep(H007): memoize the compiled validator by schema identity

metric   p95_latency_ms 182.4 -> 147.3 (-19.2%)
noise    ±2.1
claim    per-request schema compilation dominates p95
board    https://claude.ai/code/artifact/… (or the page path)
```

The subject is `keep(H{id}): ` + the approach in one line; the body is the measurement
the experimenter's commit could not know. `metric` is best-before → measured-after on the
squashed tree (the re-measure, not the worktree number).

## results.tsv (3D-3)

Tab-separated, append-only, one row per measured, refuted or crashed experiment; header written at init:

```
seq	hypothesis	commit	metric	delta	expected_pct	prediction	turns	minutes	status	note
```

- `delta` — signed percent against the dispatch baseline; `expected_pct` copied from the
  hypothesis.
- `prediction` — `hit` when `delta` has the sign of `expected_pct` and at least half its
  magnitude, `miss` otherwise; `-` for `crash`, `refuted` or a hypothesis without `expected_pct`.
- `turns` — the experimenter's tool-call count when the platform's completion report carries
  one, else `-`. Never estimated.
- `minutes` — `dispatched_at` to the result file, one decimal (measurement excluded).

## Reflection (3D-4)

Record the ID, approach taken, dispatch baseline, predicted and observed delta, guard
outcome, log path, decision against current best, implementation observations, revised assumption and next
direction in the lesson. Use null for missing measurements. Cite the relevant lesson IDs
in subsequent hypotheses and explain any departure from the initial design.

## Board data (3I)

The common keys follow loop-report's contract (`title`, `slug: "rsi-loop"`, `generated`,
`summary`, `progress { state, updated (from the clock), startedAt, current, note, blockers }`,
`outcome`); the view's keys are:

```json
"run": {
  "branch": "rsi-loop/p95-latency-ms", "bestCommit": "a1b2c3d",
  "pr": { "base": "feat/validator", "url": null },
  "metric": { "name": "p95_latency_ms", "direction": "lower", "baseline": 182.4, "noiseBand": 2.1, "best": 151.0, "target": 120 },
  "budget": { "done": 6, "max": 10, "parallel": 2, "placement": "local", "experimentMinutes": 60 },
  "strategist": { "tier": "session", "escalated": false, "consecutiveDiscards": 1 },
  "terminatedReason": null
},
"hypotheses": [
  { "id": "H007", "seq": 5, "claim": "…", "experiment": "…", "expectedDelta": "-15% ~ -25%", "expectedPct": -20,
    "status": "keep",
    "worker": { "model": "opus", "effort": "medium", "worktree": ".rsi-loop/worktrees/H007", "dispatchId": "" },
    "touches": ["src/validate.ts"], "dependsOn": [], "priority": 2,
    "metric": 151.0, "delta": -19.2, "commit": "9f8e7d6", "startedAt": "…", "measuredAt": "…", "turns": 14, "minutes": 11.5,
    "ifConfirmed": ["…"], "ifRefuted": ["…"], "note": "…", "obstacle": "" }
]
```

- `experiment` is the hypothesis's `goal` until the result file exists, then its `approach`.
- `hypotheses` mirrors `hypotheses/*.json` + `results.tsv`: every hypothesis the run has seen,
  with `status` as in 3C (`pending … cancelled`), `seq` = its row in
  results.tsv (every finished one, `refuted` and `crash` included), `metric` the measured value, `delta` the signed percent against the dispatch baseline,
  `worker` the model the role ran on (plus worktree). Claims, notes, and obstacles are translated into one plain Korean line each;
  the session's English JSON is not pasted through.
- `run.pr` is `{ base, url }` — `base` the resolved `pr_base` (`"none"` when the PR is off),
  `url` null until 3F opens it; the page shows the tile only when `run.pr` is present.
- `run.terminatedReason` is null until 3F, then one of `budget_exhausted`, `target_reached`,
  `exhausted`, `plateau`, or `paused` (3G's measurement pause). `validate.py` refuses an
  `outcome` without it.
- `progress.current` is the one line the coordinator is on right now ("H007 측정 중", "다음 가설
  검토 중"); `progress.blockers` carries anything that stops the run — 3G's paused
  measurement, a worktree that cannot be created — with the checkable fact in `detail`.
- `expectedPct`, `turns`, `minutes` mirror the `results.tsv` columns (`null` for `-`); measured
  hypotheses need `expectedPct` and `minutes`.
- The page derives everything else (improvement %, the trend chart, the prediction
  hit rate by § results.tsv's rule, ETA from the median experiment duration); never pre-sum
  numbers into the data.

## Final summary (3F)

```
## RSI-loop Final Summary

- Branch: rsi-loop/{slug} @ {best_commit} (in .rsi-loop/worktrees/best; your checkout is unchanged) | removed — nothing kept
- Baseline: {baseline} → Best: {best_metric} ({improvement}%), noise band ±{noise_band}
- Experiments: {done} ({kept} keep, {discarded} discard, {refuted} refuted, {crashed} crash, {conflict} conflict, {interaction} interaction)
- Wall clock: {elapsed}; {experiments/hour}; measurement time share {pct}%; median experiment {minutes} min / {turns} turns of {experiment_minutes}
- Predictions: {hit}/{judged} hit ({pct}%); median |delta − expected_pct| {pp} pp
- Strategist: session{, escalated at experiment N}
- Termination: {reason}
- PR: {url} → {pr_base} | none — nothing kept | skipped (--no-pr) | not opened — {reason}, then `git push -u origin {branch}` + `gh pr create --base {pr_base} --head {branch}`

### Kept changes (in commit order)
1. H{id} — {approach} ({delta}%); cause: {claim}
...

### Refuted hypotheses worth remembering
- H{id} — {claim} → {what the result showed}
```

## Status (Step 4)

```
## RSI-loop Status

**Branch**: rsi-loop/{slug} @ {best_commit} (in .rsi-loop/worktrees/best; removed after a run with nothing kept) → PR base {pr_base|none}
**Best**: {metric_name} {best_metric} (baseline {baseline}, {improvement}%, noise ±{noise_band})
**Experiments**: {done}/{max} — {kept} keep · {discarded} discard · {refuted} refuted · {crashed} crash · {conflict} conflict · {interaction} interaction
**Kept commits**: {kept} on the branch{ · PR {pr_url}}
**Running** ({n}/{parallel}): H012 (4/60 min) · H015 (1/60 min)
**Latest lesson**: {evidence and next direction}
**Strategist**: session{ (escalated)} · consecutive discards {n}
**Rate**: {experiments/hour}, measurement share {pct}%
**Board**: {link | tab + path | path} (from `deliver.py show --page .rsi-loop/report/rsi-loop.html`)
```

## File structure

```
.rsi-loop/                          # gitignored
├── program.md                      # init output
├── state.json                      # coordinator state, rewritten on every event
├── results.tsv                     # append-only experiment log
├── hypotheses/
│   ├── H001.json                   # session hypothesis
│   └── H001.result.json            # experimenter output
├── worktrees/best/                 # the experiment branch rsi-loop/<slug>; the user's checkout never moves
├── worktrees/H001/                 # one git worktree per running experiment (removed after measure)
├── lessons/lesson_001.json
├── logs/H001.log                   # metric stdout/stderr
├── retrospectives/retro_1.md       # written on plateau
└── report/                         # the experiment board (see 3I)
    ├── rsi-loop.data.json          # what rsi-loop writes
    ├── rsi-loop.html               # what loop-report renders
    └── rsi-loop.delivery.json      # deliver.py's route record; rsi-loop never reads it (use `deliver.py show`)
```
