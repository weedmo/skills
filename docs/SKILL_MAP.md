# Skill & Framework Routing Guide

A decision aid for picking the right approach per task. Built from the installed
harness (superpowers + graft) and the native Workflow tool.

> **Golden rule:** Ceremony scales to the task. Three *independent* inputs decide
> the approach — never collapse them into one axis.

---

## 0. The three independent inputs

| Input | Question | Decides |
| :-- | :-- | :-- |
| **Clarity** | Are the requirements unambiguous? | How much **interview / human gating** |
| **Scale** | How big, and do the parts run in parallel? | Which **execution engine** |
| **Risk** | How costly is a wrong direction / a bad change? | How deep the **verification gates** |

These are orthogonal. A task can be *clear + large + high-risk* (skip interview,
fan out with a workflow, but add adversarial verification gates).

### weed-harness purpose loops

Each loop is two main sessions joined by one confirmed spec file
(`docs/design/purpose-loops.md`). The main session writes; subagents only do lookups
(Grok first), independent parallel deliverables, the one Codex review, and the Codex
As-Is / To-Be visuals.

| Purpose | Plan session | Build session |
| :-- | :-- | :-- |
| Feature | `matt-design` → `kind: feature` | `matt-auto --spec` (implements in-session; QA ∥ review on Codex) |
| Performance / Rust | `matt-design` + `rust-rewrite` steps 1–3 → `kind: optimize` | `autocode init --spec` → `run` |
| Autoresearch | `matt-design` → `kind: research` (fixed evaluation) | `autocode init --spec` → `run` |
| Bug / codebase improvement | — (one session) | `matt-fix` (`--improve` from `improve-codebase-architecture`): options → pick → fix + tests → pstack `correct` → `no-comments` → `review-gate` |

---

## 1. TL;DR decision flow

```
[1] Requirements clear?
      ├─ NO  → clarify first: brainstorming (superpowers)
      │         (resolve ambiguity, THEN re-evaluate)
      └─ YES → skip heavy interview and execute

[2] Now pick the EXECUTION ENGINE by scale:
      trivial (typo, 1-liner, obvious fix) → just do it directly (NO skill)
      small / sequential                   → single skill: test-driven-development / systematic-debugging
      large / sequential + review matters   → subagent-driven-development (superpowers)
      large / parallel / audit / migration  → Workflow tool (ultracode)

[3] Apply RISK modifier (independent of clarity):
      high risk → add gates even when clear:
                  verification-before-completion + /code-review before merging
```

---

## 2. Decision matrix

| Clarity | Risk | Scale | Recommended path |
| :-- | :-- | :-- | :-- |
| Vague | — | — | **brainstorming first**, then re-judge |
| Clear | Low | trivial / small | **Direct** or single skill (test-driven-development / systematic-debugging) |
| Clear | Low | large · parallel | **Workflow / ultracode** |
| Clear | Low | large · sequential | **subagent-driven-development** (autonomous) |
| Clear | **High** | large | Autonomous + **verification gates** (verification-before-completion → /code-review) |

**Anti-pattern:** Running brainstorming's HARD-GATE or a workflow on a trivial fix.
That is over-engineering and contradicts "Simplicity First". superpowers is NOT
the "simple/auto" tier — it is ceremony-heavy.

---

## 3. The execution engines (same layer, different shapes)

All of these are *execution-layer* tools. They differ on **autonomy**,
**parallelism**, and **who drives the control flow**.

| Engine | Source | Flow driver | Parallel? | When |
| :-- | :-- | :-- | :-- | :-- |
| **Direct** | — | me | no | trivial / small |
| **subagent-driven-development** | superpowers | model (me) | sequential, review-gated | large sequential, review quality matters, same session |
| **executing-plans** | superpowers | model (me) | sequential, parallel session | large sequential, separate session |
| **Workflow / ultracode** | native tool | **code (JS script)** | **massively parallel** fan-out | large, independent units, audits, migrations |

**Loop vs Workflow:** a loop repeats over *time* (1 context, N iterations). A
workflow distributes over *space* (N agents, parallel — and may *contain* loops).
They are different axes, not synonyms.

---

## 4. Skill catalog by category (Claude side)

### Design / planning (front of the pipeline)
- **brainstorming** (superpowers) — idea → approved spec, HARD-GATE before any code
- **writing-plans** (superpowers) — spec → multi-step implementation plan

### Execution
- **subagent-driven-development** (superpowers) — fresh impl agent + review per task
- **executing-plans** (superpowers) — same, in a parallel session
- **Workflow / ultracode** (native) — parallel agent fan-out, adversarial verify
### Debugging
- **systematic-debugging** (superpowers) — disciplined debugging loop

### Verification / quality
- **verification-before-completion** (superpowers) — evidence before claiming done
- **code-review** (`/code-review`, `ultra` for cloud multi-agent)
- **simplify** — reuse/simplification/efficiency cleanups (quality, not bugs)
- **receiving/requesting-code-review** (superpowers)

### Infrastructure
- **using-git-worktrees** (superpowers) — isolated workspace before feature work;
  prerequisite for parallel/subagent execution
- **worktree-spawn** (`commands/worktree-spawn.md`, `scripts/worktree-spawn.sh`) — deterministic PORT_BASE for parallel
  multi-port dev servers; a command/script, not a skill

### Architecture / knowledge
- **graft** (standalone, `npm i -g @nanonets/graft`; MCP server registered by
  `auto-update.sh`) — code → symbol/call graph, queried before reading source
- **understand-anything** — codebase → interactive knowledge graph

---

## 5. Cross-agent loop skills

Long-running delegated loops share one runtime, shipped in **weed-harness** (repo root
`skills/`, installed on every platform):

- **loop-report** — the live progress page of a run and its delivery (system opener →
  path), plus autocode's view under `views/autocode` with its templates and prompts
- **model-routing** — Codex · OpenCode · hc only: the Default / Deep task tiers plus the review/QA rule table (`gate-route.mjs`), with the model and
  reasoning-effort pair per platform (Codex `spawn_agent` by role name — the roles live in
  `~/.codex/agents/*.toml` and also pin tier and verbosity —, Claude Code agents, OpenCode, hc
  agent commands) and the escalation ladder (`matt-deep-max` / `strategist-max` as the one
  `max` rung); `codex-budget.mjs` takes Codex out of review/QA routes and pr-visual's build
  while its plan use is at the cap
- **hc-workers** — how the loops run subagents as Herdr workers on both platforms: hc templates
  generated from the role files, one visible tab per run, file-based reports, a bounded wait loop
- **loop-gates** — how the loops use the upstream unlazy skill so "done" is a re-verified
  ledger, not a report
- **review-gate** — cross-model review node: one reviewer from the writer's other family (Codex, or Claude for Codex-written code) reviews on the route
  `model-routing/scripts/gate-route.mjs` returns, findings and triage as JSON under `.review/`,
  a verdict that counts only for the reviewed HEAD; the reviewer gets the repo rules
  (`REVIEW.md`, `AGENTS.md`, `CLAUDE.md`, …) as they are at the base (`scripts/rules.mjs`)
- **qa-gate** — behavioural QA node: acceptance criteria as re-runnable scenario scripts against
  the running app, evidence under `.qa/`, judged criteria as manual gates
- **pr-visual** — As-Is / To-Be change-point page before every loop PR, built by Codex: change points
  side by side, flow diagrams, web recordings inlined; shown as an Artifact (Codex via `deliver.py`, else
  locally). The PR body gets text only
- **rust-rewrite** — every platform: oracle-first rewrite or port of any codebase to Rust (profile →
  frozen differential gates → boundary design → stepwise port → equivalence + scaling benchmarks),
  with per-language pitfall references (Python/PyO3, C/C++, Go, JS/TS, JVM, C#). Optional
  `fast-anything` path for a few hot pure functions when that CLI is available; rust-rewrite
  gates it does not cover still apply.
- **html-plan** — vendored unchanged from plannotator/effective-html (MIT): renders matt-design's
  spec as one HTML plan page (`reports/<slug>-plan.html`) for the user to confirm or correct
- **setup** — Claude Code only: user-level setup of the statusLine HUD and the opt-in hooks
  (`language-rule`, `auto-update`); idempotent, installs no skills or plugins (`/setup`)

On top of it, two loops with different graphs:

- **matt-loop** (`plugins/matt-loop-claude/skills/` on Claude Code, `plugins/matt-loop-codex/skills/` elsewhere; the `antigravity` platform gets only `pr-babysit`): **matt-design** is the plan session (it also renders the current design as a page on request); **matt-auto** executes a confirmed
  matt-design spec in the session itself (tickets in the log, implemented and verified in order,
  then `qa-gate` and `review-gate` in parallel on the other family, at most two fix cycles, optional
  PR via `--dev`/`--main` with the `pr-visual` As-Is / To-Be page; see
  `matt-auto/references/execution-core.md`); **pr-babysit** (Codex edition only; Claude Code uses the built-in `/ship` / `/steward`) shepherds one open PR without merging and
  resolves an active merge/rebase (`references/merge-conflicts.md`)
  The same matt-loop plugin also ships the mattpocock engineering skills (synced from
  mattpocock/skills), each at one point of the pipeline in §6:
  - clarify / design — **grilling** (stress-test a plan or decision one question at a time),
    **domain-modeling** (project glossary `GLOSSARY.md` and ADRs), **prototype** (a throwaway
    build that answers one design question), **codebase-design** (deep-module vocabulary; the
    shared reference for design and refactor skills)
  - plan — **to-spec** (turn the conversation so far into a spec on the issue tracker, no
    interview; `matt-design` is the loop's own spec writer)
  - execute — **tdd** (red-green-refactor, one vertical slice at a time)
  - debug / improve — **diagnosing-bugs** (the reproduce → hypothesise → verify loop `matt-fix`
    starts from), **improve-codebase-architecture** (scan for deepening candidates as an HTML
    report; `matt-fix --improve` applies the pick), **matt-fix** (fix loop for a bug or picked
    candidate)
  - deliver — **pr** (PR body), **code-review** (Codex edition only: Standards and Spec review
    of the changes since a fixed point, in parallel)
  - after / around — **retro** (retrospective on a coding session), **writing-for-agents**
    (write or edit skills, `AGENTS.md`, `CLAUDE.md`), **setup-matt-pocock-skills** (run once per
    repo: issue tracker, triage labels, domain-doc layout)
- **auto-loop** (`plugins/auto-loop-claude/skills/` on Claude Code, `plugins/auto-loop-codex/skills/` elsewhere): **autocode** runs a hypothesis-driven parallel
  improvement loop (`init --spec` replaces its interview with a matt-design spec; each experiment
  gets a fixed `experiment_minutes`), publishing its experiment board (expected vs actual delta,
  prediction hit rate) through loop-report and ending in a PR of the kept changes (one squash
  commit each, on a worktree branch; `run --pr <base>` / `--no-pr`)
- **graft** (`graft mcp`, registered in `~/.codex/config.toml` by `auto-update.sh`) stays a standalone install

Native plugin and npx installation availability differs by platform; see the repository README.

---

## 6. The canonical pipeline (substantial work)

```
brainstorming                 ← clarify (if vague)
        ↓
writing-plans                 ← plan
        ↓
using-git-worktrees           ← isolated workspace
        ↓
EXECUTE  ── pick by scale ──→  subagent-driven / executing-plans / Workflow
        ↓
verification-before-completion + code-review
        ↓
finishing-a-development-branch
```

Not every task uses every stage. Trivial work skips the whole thing — just do it.

---

## 7. Quick anti-pattern checks

- Trivial fix → reaching for brainstorming/workflow = **over-engineering**
- Treating superpowers as the "simple/auto" tier = **backwards** (it is heavy)
- Picking "superpowers vs workflow" by clarity = **wrong axis** (clarity → interview;
  scale → engine)
- Running a workflow on tightly-coupled sequential tasks = **wasted parallelism**
  (use subagent-driven instead)
- Autonomous execution on a vague spec = **fast path to confidently-wrong output**
