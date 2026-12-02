# autocode run and resume

Read for `/autocode run` and `/autocode resume` after SKILL.md's Steps 0–1. Step numbers match SKILL.md; Step 2 (init) lives in [init.md](init.md).

## Step 3: Run (`/autocode run`)

The session running this skill is the **coordinator**. It owns scheduling, measurement, keep/discard, merging, state, and the conversation with the strategist. It never edits target code and never reasons about what to try next — that is the strategist's job.

### 3A: Pre-flight

1. `program.md` exists, target files exist, working tree clean (else stop and say so).
2. Create the experiment branch in its own worktree — the user's checkout is never moved. If `$WORKTREE_DIR/best` already exists: a `state.json` whose `terminated_reason` is null means an interrupted run → stop and say `run /autocode resume`; otherwise `git worktree remove --force` it. Then `git worktree prune` and `git worktree add "$WORKTREE_DIR/best" -b "autocode/<slug>" HEAD`. `<slug>` is the spec's `slug` when program.md names a spec, else `metric_name` slugified (`p95_latency_ms` → `p95-latency-ms`); if the branch exists, append `-2`, `-3`, …. Run `worktree_setup` inside it if set. Record `base_branch` and `base_commit` (this HEAD) in `state.json`. `best` always means the head of this branch, and every command that touches it runs inside `$WORKTREE_DIR/best`. Resolve `pr_base`: `--pr <base>` / `--no-pr` → else program.md `pr_base` → else `base_branch`.
3. Run the guard on the unmodified code inside `$WORKTREE_DIR/best`; abort if it fails.
4. Resolve routing (3H). Probe hc per `$hc-workers` (`--roles ~/.codex/agents`; with `--on`, also `hc machine ls`). Without hc, workers are in-session subagents in local worktrees, said once on the board.
5. Load lessons from `$LESSONS_DIR/*.json`.
6. **Probe report delivery** — `python3 <loop-report's dir>/assets/deliver.py probe --page .autocode/report/autocode.html` (the page need not exist yet) and print its answer with the other pre-flight facts (`Report delivery: link` / `tab — <why>` / `path — <why>`). Print `PR: autocode/<slug> → <pr_base>` (or `PR: none`) in the same block.

### 3B: Baseline and noise band

Run the metric command **three times** on the unmodified code in `$WORKTREE_DIR/best`, serially. Validate each value is a finite number (abort with the raw output otherwise). Record `baseline` = median of the three and `noise_band` = max |run − median|, floored at 0.5% of |median|. A change counts as an improvement only when it beats `best_metric` by more than `noise_band` in the configured direction. This is the only keep/discard rule in the whole loop.

Write `state.json` (`<board>/reference.md` § state.json: branch, base_branch, base_commit, pr_base, pr_url, baseline, noise_band, best_metric, best_commit, experiments_done, max_experiments, parallel, strategist_tier, strategist_agent_id, running, consecutive_discards, escalated, terminated_reason). Display the baseline, noise band, branch, PR base, parallelism, strategist tier, and worker placement, then **publish the board for the first time** (3I) — `progress.state: running`, the metric strip, an empty frontier. From here on every state change republishes it.

### 3C: Spawn the strategist (persistent)

Spawn one persistent strategist (`auto-loop:strategist` on Claude Code; Codex `strategist`, or `strategist-max` for hard; see 3H). Keep its id in `state.json`. Codex: `send_message` while running, `followup_task` after completion. Other platforms use their continuation tool. Follow `$model-routing` for fallbacks and effort-changing handoffs; preserve context except on escalation or session loss.

Its first prompt carries the **strategist brief** (`<board>/reference.md` § Strategist brief, verbatim), `program.md`, the baseline and noise band, the lessons, the target file paths, and the hypothesis schema (§ Hypothesis: id, claim, experiment, expected_delta, touches, depends_on, difficulty default|deep, if_confirmed, if_refuted, priority, status), and asks for the **initial frontier**: at least `2 × parallel` hypotheses, preferring disjoint `touches`. Hypothesis `status` moves `pending → running → measured → keep | discard | crash | conflict | interaction | cancelled`. On every result event the strategist replies with a frontier delta — `add`, `cancel`, `reprioritize`, `escalate`, `note` (§ Strategist reply) — never a new plan.

### 3D: Scheduler loop (event-driven)

The coordinator runs this loop until 3F terminates it. Every state change is written to `state.json` immediately (atomic write), every result appended to `results.tsv`, and every state change **republishes the board** (3I): a dispatch, a measurement, a keep/discard, a strategist delta applied, a plateau or escalation. Not on a timer, not per commit.

```
loop:
  # 1. FILL — keep `parallel` experiments running
  frontier = hypotheses with status=pending whose depends_on are all keep, sorted by priority
  for H in frontier while len(running) < parallel:
      skip H if H.touches intersects touches of any running hypothesis
      dispatch(H)                              # 3D-1
  # 2. WAIT for the first completion (never for the whole batch)
  H = next finished experimenter (task notification)
  # 3. MEASURE — serial critical section (3D-2)
  # 4. DECIDE + MERGE — arithmetic (3D-3)
  # 5. FEED BACK — one message to the strategist, apply its delta (3D-4)
  # 6. TERMINATE? (3F) else loop
```

If the frontier is empty while nothing is running, ask the strategist for a refill once; if it returns nothing twice in a row, terminate with `exhausted`.

#### 3D-1: Dispatch one hypothesis

1. Worktree: `git worktree add "$WORKTREE_DIR/H{id}" -b "autocode/H{id}" "$best_commit"`. Run `worktree_setup` inside it if set (note the duration on the first run; if it dominates, say so in the final summary).
2. Route by `difficulty` (3H) and spawn the experimenter **in the background** with the **experimenter prompt** (`<board>/reference.md` § Experimenter prompt, verbatim): edit only `touches`, never `forbidden_zones`, respect `immutable_constraints`; smallest change; guard with at most two fix-and-retry rounds; commit `experiment(H{id}): {short}`; write `.autocode/hypotheses/H{id}.result.json` (`status: implemented | crash | beyond_scope`, `commit`, `summary`, `observations`, `obstacle`) in the main checkout; never run the metric, merge, touch other worktrees, or install hooks. hc placement (whenever 3A's probe succeeded; the strategist too): start it per `$hc-workers` with the route's template and the same prompt plus the lifecycle lines. A report is verified by reading the result file and the branch; it is a signal, not evidence.
3. Set `H.status = running`, add to `state.running`, log the route in `results.tsv` later.

#### 3D-2: Measure (serial)

The coordinator itself runs the metric, one experiment at a time, in the worktree:

1. `result.status` `crash` → record `crash`, skip measurement.
2. `beyond_scope` → re-dispatch once on the next route up (default→deep); a `deep` `beyond_scope` becomes `discard` with note `beyond_scope`. Do not count it as an experiment.
3. Otherwise run `metric_command` in the worktree, output to `$LOGS_DIR/H{id}.log`, parse the last line as a number. Non-finite → `crash`. If `screen_command` exists, run it first and skip the full metric when the screen is worse than `best` by more than `noise_band` (record `discard`, note `screened`).
4. Nothing else may run the metric while this step runs. Experimenters never run it.

#### 3D-3: Decide and merge (arithmetic)

```
improved = better_by(metric, best_metric) > noise_band   # in metric_direction
if not improved:
    status = discard; consecutive_discards += 1
else:                                                     # inside $WORKTREE_DIR/best
    git merge --squash autocode/H{id}
    if conflict:  git reset --hard; status = conflict     # another keep touched the same lines
    else:
        re-measure once on the squashed tree (serial, same rules)
        if merged is not finite: git reset --hard; pause the run (3G)
        if better_by(merged, best_metric) > noise_band:
            git commit -m "perf(H{id}): {claim, one line}" -m "{measurement body}"
            status = keep; best_metric = merged; best_commit = HEAD; consecutive_discards = 0
        else:
            git reset --hard; status = interaction        # kept changes cancelled each other
```

One kept hypothesis is one commit on the experiment branch, its message carrying the measurement body (`<board>/reference.md` § Keep commit — metric before → after with delta, noise band, route, claim, board link). The experimenter's `experiment(H{id})` commit stays on `autocode/H{id}` as the squash's source and is deleted with the branch below; `reset --hard` after a failed re-measure discards the staged squash and leaves `best_commit` untouched.

Then: append `results.tsv` (`seq, H{id}, route, commit, metric, delta, status, note`), write a lesson to `$LESSONS_DIR/lesson_{seq}.json` (`{iteration, type, description, action, tags}`), `git worktree remove --force "$WORKTREE_DIR/H{id}"`, `git branch -D autocode/H{id}`, `experiments_done += 1`. `conflict` and `interaction` mean two hypotheses were not independent; both go to the strategist as such.

#### 3D-4: Feed back one result

Send the strategist a single message (`<board>/reference.md` § Result message: status, metric vs best and noise band, delta, experimenter summary and observations, consecutive discards, the frontier now, and the instruction to execute H{id}'s pre-committed `if_confirmed` / `if_refuted` as concrete hypotheses or cancellations and reply with a frontier delta).

Apply the delta: write new hypothesis files, mark cancelled ones (a cancelled hypothesis already running is left to finish — its result is still evidence), update priorities. Go back to FILL immediately; never wait for other running experiments.

### 3E: Plateau and escalation

Plateau when `consecutive_discards ≥ 5` **or** no `keep` in the last 8 measured results.

1. Ask the strategist for a retrospective → `$RETRO_DIR/retro_{n}.md` (metric trend, effective patterns, refuted directions, remaining opportunities).
2. If not yet `escalated`: on Codex, spawn `strategist-max` with the retrospective, `program.md`, `results.tsv`, and the lessons, replacing `strategist_agent_id`; on Claude Code and OpenCode, hand the same retrospective to the existing `strategist` (Deep is the ceiling). Set `escalated = true`; request a fresh frontier. Once per run.
3. If already `escalated` (or the strategist itself replied `escalate: true` while escalated): ask it for one final frontier; if that also yields no keep, terminate with `plateau`.

### 3F: Termination

Stop the loop when the first of these holds, after letting running experiments finish and be measured (their evidence is still useful):

- `experiments_done ≥ max_experiments` (when > 0) → `budget_exhausted`
- `best_metric` meets `performance_target` → `target_reached`
- frontier empty and the strategist returned nothing twice → `exhausted`
- plateau persisted through 3E → `plateau`

Then remove leftover hypothesis worktrees and end any hc workers. The user's checkout is where it was; the experiment branch sits at `best_commit` in `$WORKTREE_DIR/best`.

When `unlazy_gates: true`, run `node "$UNLAZY_DIR/scripts/gate-check.mjs" --reverify $AUTOCODE_DIR/GATES.md` first, per `$loop-gates`. Compose the summary only on `ALL MET`; otherwise record `ABANDON: <id> <reason>` in the ledger and end as an explicit handoff naming the unmet gates. `target_reached` must be backed by the target gate's measured evidence. **Gates caught** = gates UNMET on that `--reverify`; write it into the last experiment's lesson file as `"gates_caught": n` (`null` when `unlazy_gates` is false) and print it in the summary (`—` when false).

**Collect the kept changes into a PR** — three cases, decided by arithmetic:

- **No keep** → `git worktree remove --force "$WORKTREE_DIR/best"`, `git branch -D autocode/<slug>`; the summary says `PR: none — nothing kept`. The evidence stays in `results.tsv`, the lessons, and the board.
- **keep ≥ 1 and `pr_base` is `none`** → leave the branch and its worktree; the summary prints the branch and `PR: skipped (--no-pr)`.
- **keep ≥ 1 with a `pr_base`** → from `$WORKTREE_DIR/best`: first `$pstack:no-comments` over `base_commit..HEAD` (skipped without pstack; its edits are committed on the experiment branch and become `best_commit` only after the guard and metric gates pass on them), then `$review-gate` (1 cycle, base `base_commit`, writer: experimenter routes; fixes from either re-run guard and metric gates; STOP → no PR, handoff), then `git push -u origin autocode/<slug>` (plain push, never force), then `gh pr create --base <pr_base> --head autocode/<slug>` with title `perf: <metric_name> <baseline> → <best> (<improvement>%)` and the final summary + `$pr-visual` as the body, the board link (or its path) as the first line. Record the URL in `state.json` `pr_url` and in the board (`run.pr`). Never merge, never babysit. Check `git ls-remote --heads origin <pr_base>` first: no `origin`, the base not on it, a refused push, or `gh` missing or unauthenticated → one line with the reason (`PR: not opened — base not on origin`), the branch, and the exact `git push` + `gh pr create` lines; the run still ends normally. Never push the base branch yourself.

Then **publish the board one last time** (3I) with `progress.state: "done"`, `run.terminatedReason` set, and the `outcome` block: `outcome.files` measured with `git diff --numstat <base_commit>..<best_commit>` / `--name-status` (`base_commit` from `state.json`, not the base branch — the user may have kept committing there), one Korean line per file, `.autocode/**` left out. That final page is the report the user keeps; the terminal summary points at it.

**Final summary**: `<board>/reference.md` § Final summary — branch @ best_commit, baseline → best with improvement % and noise band, experiment tally by status, wall clock / experiments per hour / measurement time share, strategist tier and escalation, route tally and re-routes, `Gates caught: {n}`, termination reason, the PR line (URL, or why none), kept changes in commit order, refuted hypotheses worth remembering.

### 3G: Failure handling

- An experimenter that produces no result file within the time budget (default 60 min, or `worktree_setup` + guard duration × 3 once known, whichever is larger) is stopped and recorded as `crash` with note `timeout`. A single Deep turn can legitimately run a quarter of an hour; the budget is for a worker that stopped, not one that is still working.
- A worktree that cannot be created (dirty state, name clash) is removed and re-created once; then the hypothesis is `discard`ed with note `worktree`.
- If the metric command fails on the squashed tree in `$WORKTREE_DIR/best`, the staged squash is discarded (`git reset --hard`, `best_commit` untouched) and the run pauses with a clear message — a broken measurement is not something to loop past.

### 3H: Model routing

Tiers, pairs, dispatch mechanics, and the escalation ladder live in the shared **`$model-routing`** skill. Read it; do not restate pairs here. autocode's roles:

| autocode role | Tier | Claude Code agent | Use when |
|---|---|---|---|
| Strategist | Deep | `auto-loop:strategist` | Default strategist tier |
| Strategist (escalated) | Codex `strategist-max` | `auto-loop:strategist` | `problem_difficulty: hard`, or escalation in 3E — the only role on the `max` rung; role missing → the table's pair, reported once |
| Experimenter default | Background | `auto-loop:experimenter-default` | One-site or multi-site change inside a module: constant/flag tuning, API swap, new helper, data-structure swap, loop restructuring |
| Experimenter deep | Deep | `auto-loop:experimenter-deep` | Algorithm replacement, cross-module restructuring, concurrency, invariants |

- The strategist assigns `difficulty`; the coordinator only translates it into a route. When an experimenter reports `beyond_scope`, re-dispatch once on Deep (3D-2) and mark the hypothesis `rerouted`. **Deep is the ceiling for experimenters**; `strategist-max` is the strategist's alone.
- hc workers use the role's template, `<role>-codex`.
- Without an enforceable allowed pair, stop dispatch and report the unavailable route; never inherit the platform's default model or effort.

### 3I: The experiment board

The board is the run's status page and, at the end, its report — built and delivered by `$loop-report` with autocode's own view (`<board>/view.html`, its data checks in `validate.py` beside it). autocode owns the data; loop-report owns the page and the route. Delivery is `deliver.py`'s alone: autocode runs it and relays its answer, never opening the page itself.

**Publish** = write `$REPORT_DIR/autocode.data.json`, then:

```
python3 <loop-report's dir>/assets/render.py \
  --data .autocode/report/autocode.data.json \
  --out  .autocode/report/autocode.html \
  --view <board>/view.html
python3 <loop-report's dir>/assets/deliver.py publish --page .autocode/report/autocode.html
```

`deliver.py` keeps the route beside the page so every republish keeps the same route; that record is the script's — autocode never reads it. Relay the one-line JSON answer (`route`, `url`, `reason`) to the user. `deliver.py probe --page …` is 3A step 6; `deliver.py show --page …` prints the current route without publishing (Step 4). Publish first after the baseline (3B), then on every state change (3D), on plateau/escalation (3E), and last at termination (3F) with `progress.state: "done"` and the `outcome`.

**Data** — the common keys follow loop-report's contract (`title`, `slug: "autocode"`, `generated`, `summary`, `progress`, `outcome`); the view's keys are `run` (including `run.pr { base, url }`) and `hypotheses`, with the JSON and its rules (Korean one-liners for claims/notes/obstacles, `terminatedReason` null until 3F, `progress.current` / `blockers`, never pre-sum what the page derives) in `<board>/reference.md` § Board data. Read it before the first publish.

---

## Step 5: Resume (`/autocode resume`)

1. Require `program.md` and `state.json`; otherwise say `No run to resume. Run /autocode init then /autocode run.`
2. Make sure the experiment branch is in its worktree — if `$WORKTREE_DIR/best` is missing, `git worktree prune` then `git worktree add "$WORKTREE_DIR/best" "<branch>"` and run `worktree_setup` inside it if set; never check the branch out in the user's checkout. For every id in `state.running`: if its worktree and result file exist, measure it (3D-2/3D-3); if the worktree exists without a result, remove it and set the hypothesis back to `pending`.
3. Respawn the strategist on the recorded tier with `program.md`, `results.tsv`, the lessons, the latest retrospective if any, and the current frontier — this prompt is its whole context.
4. Continue at 3D.

---

## Anti-patterns

- Coordinator editing target code or proposing hypotheses itself → the expensive reasoning is spent once, on hypotheses.
- Experimenter running the metric → measurement is serial by design; a parallel benchmark is noise.
- Waiting for a whole batch before replanning, or respawning the strategist per result → the frontier is revised per result, and the strategist's context is what makes a delta cheap.
- Keeping a change inside the noise band, or trusting a worker report or an experimenter's "it's faster" → status comes from the coordinator's own measurement, nothing else.
- Running one hypothesis at a time when `parallel > 1` and the frontier has disjoint `touches` → that is the sequential loop this design replaces.
- Letting the board go stale, skipping a publish because the link was refused, or delivering with anything but `deliver.py` → the page is the user's window into the run; delivery and the build have one owner.
- Checking the experiment branch out in the user's checkout, merging a keep with `--no-ff`, pushing after every keep, or merging the PR → the branch lives in `$WORKTREE_DIR/best`, one keep is one squash commit, the PR is opened once at 3F, and merging it is the user's call.
