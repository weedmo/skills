# rsi-loop run and resume

Read for `/rsi-loop run` and `/rsi-loop resume` after SKILL.md's Steps 0–1. Step numbers match SKILL.md; Step 2 (init) lives in [init.md](init.md).

## Step 3: Run (`/rsi-loop run`)

The current session is the coordinator. Own every hypothesis and decision. Delegate implementation and independent verification to different subagents (3H). If delegation is unavailable, pause and report the missing capability.

### 3A: Pre-flight

1. `program.md` exists, target files exist, working tree clean (else stop and say so).
2. Create the experiment branch in its own worktree — the user's checkout is never moved. If `$WORKTREE_DIR/best` already exists: a `state.json` whose `terminated_reason` is null means an interrupted run → stop and say `run /rsi-loop resume`; otherwise `git worktree remove --force` it. Then `git worktree prune` and `git worktree add "$WORKTREE_DIR/best" -b "rsi-loop/<slug>" HEAD`. `<slug>` is the spec's `slug` when program.md names a spec, else `metric_name` slugified (`p95_latency_ms` → `p95-latency-ms`); if the branch exists, append `-2`, `-3`, …. Run `worktree_setup` inside it if set. Record `base_branch` and `base_commit` (this HEAD) in `state.json`. `best` always means the head of this branch, and every command that touches it runs inside `$WORKTREE_DIR/best`. Resolve `pr_base`: `--pr <base>` / `--no-pr` → else program.md `pr_base` → else `base_branch`.
3. Have the tester run the guard on the unmodified tree inside `$WORKTREE_DIR/best`; abort if it fails.
4. Resolve routing (3H). Experimenters are always in-session background subagents in local worktrees.
5. Load lessons from `$LESSONS_DIR/*.json`.
6. **Publish nothing yet**; note with the other pre-flight facts how the board is delivered (Claude Code: `Report delivery: artifact`; Codex: the answer of `python3 <loop-report's dir>/assets/deliver.py probe --page .rsi-loop/report/rsi-loop.html`). Print `PR: rsi-loop/<slug> → <pr_base>` (or `PR: none`) in the same block.

### 3B: Baseline and noise band

Have the tester run the metric command **three times** on the unmodified tree in `$WORKTREE_DIR/best`, serially. Validate each value is a finite number (abort with the raw output otherwise). Record `baseline` = median of the three and `noise_band` = max |run − median|, floored at 0.5% of |median|. A change counts as an improvement only when it beats `best_metric` by more than `noise_band` in the configured direction. This is the only keep/discard rule in the whole loop.

Write `state.json` (`<board>/reference.md` § state.json: branch, base_branch, base_commit, pr_base, pr_url, baseline, noise_band, best_metric, best_commit, experiments_done, max_experiments, parallel, board_url, running, consecutive_discards, escalated, terminated_reason). Display the baseline, noise band, branch, PR base, effective budget and goal, then **publish the board for the first time** (3I) — `progress.state: running`, the metric strip, an empty frontier. From here on every state change republishes it.

### 3C: Form one hypothesis in the current session

Check 3F before proposing anything, including at baseline. Inspect the current best code, goal gap, logs, lessons and prior predictions. Identify the most informative remaining uncertainty. Write one new `$HYP_DIR/H{id}.json` (§ Hypothesis) with a falsifiable claim, predicted effect, scoped change, difficulty, and possible responses to either outcome. Record supporting evidence and why this differs from previous attempts. Never delegate hypothesis generation or lock in future rounds.

### 3D: Schedule independent hypotheses

Repeat 3C for each free slot up to `parallel` and available agents. Reserve one round per ID before dispatch. For positive budgets require `experiments_done + len(running) < max_experiments`. Persist each running ID, phase, base commit, base metric and agent IDs atomically in state.json. Refresh the board (3I) on transitions.

Require all `depends_on` kept, disjoint edits and no logical dependency. Use separate worktrees and logs. Independent implementations and tests may overlap when fixtures, ports, services and resources are isolated. Serialize noisy benchmarks and shared resources. When unsure, wait.

Process the first completion immediately. Advance each ID through implementation then independent testing. Serialize decisions and changes to best. Reflect on each result before refilling a slot, without waiting for peers. If no eligible work remains while IDs are active, wait for evidence.

#### 3D-1: Dispatch one hypothesis

1. Worktree: `git worktree add "$WORKTREE_DIR/H{id}" -b "rsi-loop/H{id}" "$best_commit"`. Run `worktree_setup` inside it if set (note the duration on the first run; if it dominates, say so in the final summary). Record `dispatched_at`.
2. Route by `difficulty` (3H) and spawn the experimenter **in the background** via 3H and the **experimenter prompt** (`<board>/reference.md` § Experimenter prompt, verbatim, with `experiment_minutes`): edit only `touches`, never `forbidden_zones`, respect `immutable_constraints`; smallest change; local guard before commit; commit `experiment(H{id}): {short}`; write `.rsi-loop/hypotheses/H{id}.result.json` (`status: implemented | crash | beyond_scope`, `commit`, `summary`, `observations`, `obstacle`) in the main checkout; never run the metric, merge, touch other worktrees, or install hooks. The completion notification is verified by reading the result file and the branch; it is a signal, not evidence.
3. Update the reserved entry in `state.running` with the worker ID.

#### 3D-2: Independent testing

1. For `crash`, skip measurement. For `beyond_scope`, retry once on deep in the same round. Record a second failure as crash with the obstacle.
2. Verify the reported commit matches the clean experiment branch and its diff respects scope and preserves evaluation. Reject invalid submissions as crash.
3. Dispatch a separate tester (§ Tester prompt) on that revision. Await the guard and metric logs. A failed guard, command error or non-finite last line means crash. If configured, screen after the guard and discard with the screen value when worse than the dispatch baseline by more than the noise band. Otherwise require the full metric.
4. Check the returned revision, exit codes and raw values. Never use the implementer's own checks as the verdict. Only a valid full measurement enters 3D-3.

#### 3D-3: Decide and merge (arithmetic)

```
improved = better_by(metric, dispatch_base_metric) > noise_band   # in metric_direction
if not improved:
    status = discard; consecutive_discards += 1
else:                                                     # inside $WORKTREE_DIR/best
    git merge --squash rsi-loop/H{id}
    if conflict:  git reset --hard; status = conflict     # another keep touched the same lines
    else:
        have the tester rerun guard and full metric on the staged squash
        if guard fails or merged is not finite: git reset --hard; pause the run (3G)
        if better_by(merged, best_metric) > noise_band:
            git commit -m "keep(H{id}): {claim, one line}" -m "{measurement body}"
            status = keep; best_metric = merged; best_commit = HEAD; consecutive_discards = 0
        else:
            git reset --hard; status = interaction        # kept changes cancelled each other
```

One kept hypothesis is one commit on the experiment branch, its message carrying the measurement body (`<board>/reference.md` § Keep commit — metric before → after with delta, noise band, route, claim, board link). The experimenter's `experiment(H{id})` commit stays on `rsi-loop/H{id}` as the squash's source and is deleted with the branch below; `reset --hard` after a failed re-measure discards the staged squash and leaves `best_commit` untouched.

For every terminal result, including skipped measurements, append `results.tsv` (columns, turns and minutes: `<board>/reference.md` § results.tsv), write a lesson to `$LESSONS_DIR/lesson_{seq}.json` (`{iteration, type, description, action, tags}`), `git worktree remove --force "$WORKTREE_DIR/H{id}"`, `git branch -D rsi-loop/H{id}`, `experiments_done += 1`. Clear only this active ID. Count each hypothesis exactly once, including failures. Retries and additional measurements cost no extra rounds.

#### 3D-4: Reflect before choosing again

In the same session, compare prediction to actual effect, reconcile experimenter observations with independent test evidence, and update the lesson (§ Reflection). Distinguish failed execution from a refuted claim. Explain what changed in your understanding and which assumption to test next. Report progress toward the goal. Check 3F, then 3E and return to the scheduler. Reconsider even prewritten follow-ups. Pursue new mechanisms outside the initial design when evidence warrants, keeping the goal, evaluation and boundaries fixed.

### 3E: Plateau

After five consecutive discards or eight rounds without a keep, write a retrospective to `$RETRO_DIR/retro_{n}.md`. Inspect fresh profiling or failure evidence and change approach. Mark escalated and reset the plateau window. If stuck again, re-examine assumptions and search for another viable direction before declaring exhaustion.

### 3F: Termination

Check in order before every round:

- Target set and best meets it in the configured direction → `target_reached`.
- Positive limit reached → `budget_exhausted`.
- No active IDs and no distinct testable hypothesis after fresh investigation (3E) → `exhausted`. Explain the blocker. Finishing the initial ideas alone never qualifies.

Stop dispatch on target or budget. Drain active IDs through reflection before finalizing. Report any remaining gap. For zero rounds use run-level gate counts and omit per-round statistics.

Then remove leftover hypothesis worktrees. The user's checkout is where it was; the experiment branch sits at `best_commit` in `$WORKTREE_DIR/best`.

When `unlazy_gates: true`, have the tester run `node "$UNLAZY_DIR/scripts/gate-check.mjs" --reverify $LOOP_DIR/GATES.md` first, per `$loop-gates`. Compose the summary only on `ALL MET`; otherwise record `ABANDON: <id> <reason>` in the ledger and end as an explicit handoff naming the unmet gates. `target_reached` must be backed by the target gate's measured evidence. **Gates caught** = gates UNMET on that `--reverify`; write it into the last experiment's lesson file as `"gates_caught": n` (`null` when `unlazy_gates` is false) and print it in the summary (`—` when false).

**Collect the kept changes into a PR** — three cases, decided by arithmetic:

- **No keep** → `git worktree remove --force "$WORKTREE_DIR/best"`, `git branch -D rsi-loop/<slug>`; the summary says `PR: none — nothing kept`. The evidence stays in `results.tsv`, the lessons, and the board.
- **keep ≥ 1 and `pr_base` is `none`** → leave the branch and its worktree; the summary prints the branch and `PR: skipped (--no-pr)`.
- **keep ≥ 1 with a `pr_base`** → from `$WORKTREE_DIR/best`: first pstack `no-comments` over `base_commit..HEAD` (skipped without pstack; its edits are committed on the experiment branch and become `best_commit` only after the guard and metric gates pass on them), then `$review-gate` (1 cycle, base `base_commit`, writer from the experimenter routes; a fix from either re-runs guard and metric gates; STOP → no PR, handoff), then `git push -u origin rsi-loop/<slug>` (plain push, never force), then `gh pr create --base <pr_base> --head rsi-loop/<slug>` with title `<metric_name>: <baseline> → <best> (<improvement>%)` and the repository PR policy, including summary, a `$teach-me` As-Is / To-Be page when the change is code a reviewer must follow, and the board URL. Record the URL in `state.json` `pr_url` and in the board (`run.pr`). Never merge, never babysit. Check `git ls-remote --heads origin <pr_base>` first: no `origin`, the base not on it, a refused push, or `gh` missing or unauthenticated → one line with the reason (`PR: not opened — base not on origin`), the branch name, and the exact `git push` + `gh pr create` lines for the user; the run still ends normally. Never push the base branch yourself.

Then **publish the board one last time** (3I) with `progress.state: "done"`, `run.terminatedReason` set, and the `outcome` block: `outcome.files` measured with `git diff --numstat <base_commit>..<best_commit>` / `--name-status` (`base_commit` from `state.json`, not the base branch — the user may have kept committing there), one Korean line per file, `.rsi-loop/**` left out. That final page is the report the user keeps; the terminal summary points at it.

**Final summary**: `<board>/reference.md` § Final summary — branch @ best_commit, baseline → best with improvement % and noise band, experiment tally by status, wall clock / experiments per hour / measurement time share, goal and latest lesson, route tally and re-routes, `Gates caught: {n}`, termination reason, the PR line (URL, or why none), kept changes in commit order, refuted hypotheses worth remembering.

### 3G: Failure handling

- Each experiment gets `experiment_minutes` (program.md, default 60) from `dispatched_at`. With no result file by then, stop the experimenter and record `crash`, note `timeout`; the session sizes hypotheses to that budget.
- If worktree creation fails, retry with a fresh unique name. Record crash on repeated failure. Only clean up worktrees and branches created for this ID.
- If the metric command fails on the squashed tree in `$WORKTREE_DIR/best`, the staged squash is discarded (`git reset --hard`, `best_commit` untouched) and the run pauses with a clear message — a broken measurement is not something to loop past.

### 3H: Roles and hosts

| rsi-loop role | Claude Code | Codex | Use when |
|---|---|---|---|
| Independent tester | `weed-harness:rsi-tester` | generic read-only agent with shell access | Baseline, candidate, squash and final checks |
| Experimenter default | `weed-harness:experimenter-default` | `experimenter-default` | One-site or multi-site change inside a module: a constant, flag, prompt or config, an API swap, a new helper |
| Experimenter deep | `weed-harness:experimenter-deep` | `experimenter-deep` | Algorithm replacement, cross-module restructuring, concurrency, invariants |

- The roles carry no model: they run on the session's model unless the user named one
  for a role at init (`program.md` Routing), which is then passed at spawn.
- Use Claude Code Agent or Codex spawn_agent. On Codex include the tester instructions from `agents/rsi-tester.md` at plugin root when available and always send § Tester prompt. Keep tester and implementer identities separate. Apply 3D isolation rules to tester calls.

### 3I: The experiment board

The board is the run's status page and, at the end, its report — built by `$loop-report` with rsi-loop's own view (`<board>/view.html`, its data checks in `validate.py` beside it) and delivered per host (below). rsi-loop owns the data; loop-report owns the page.

**Publish** = write `$REPORT_DIR/rsi-loop.data.json`, then:

```
python3 <loop-report's dir>/assets/render.py \
  --data .rsi-loop/report/rsi-loop.data.json \
  --out  .rsi-loop/report/rsi-loop.html \
  --view <board>/view.html
```

then deliver `.rsi-loop/report/rsi-loop.html`, the same file path every time so every republish keeps the same route. Claude Code: the Artifact tool (the first publish passes a `favicon`); record the URL in `state.json` `board_url`. Codex: `python3 <loop-report's dir>/assets/deliver.py publish --page .rsi-loop/report/rsi-loop.html` and relay its one-line answer. Publish first after the baseline (3B), then on every state change (3D), on plateau/escalation (3E), and last at termination (3F) with `progress.state: "done"` and the `outcome`.

**Data** — the common keys follow loop-report's contract (`title`, `slug: "rsi-loop"`, `generated`, `summary`, `progress`, `outcome`); the view's keys are `run` (including `run.pr { base, url }`) and `hypotheses`, with the JSON and its rules (Korean one-liners for claims/notes/obstacles, `terminatedReason` null until 3F, `progress.current` / `blockers`, never pre-sum what the page derives) in `<board>/reference.md` § Board data. Read it before the first publish.

---

## Step 5: Resume (`/rsi-loop resume`)

1. Require `program.md` and `state.json`; otherwise say `No run to resume. Run /rsi-loop init then /rsi-loop run.`
2. Make sure the experiment branch is in its worktree — if `$WORKTREE_DIR/best` is missing, `git worktree prune` then `git worktree add "$WORKTREE_DIR/best" "<branch>"` and run `worktree_setup` inside it if set; never check the branch out in the user's checkout.
3. Rebuild session context from the goal, program, results, hypotheses, logs, lessons and retrospective. Reconcile each active phase with git and recorded IDs. Finish missing testing, accounting or reflection exactly once. If interrupted during implementation, reconnect or retry the same ID after stopping any stale worker. Verify staged changes before continuing a squash.
4. Apply 3F before returning to the scheduler. Never restart the budget or reuse a stale plan.
