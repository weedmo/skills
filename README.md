# weed-plugins

One repo, per-loop plugins. An AI-CLI harness by weedmo — installable skill packs
for **Claude Code, Codex, opencode, and gemini-cli**.

| Plugin | Where | What | Required |
|--------|-------|------|----------|
| `weed-harness` | repo root | The shared runtime every loop builds on — `loop-report` (live progress page and the loops' views; Artifact on Claude Code, local HTML elsewhere), `model-routing` (Codex-side model/effort tiers), `loop-gates` (unlazy-backed completion) — plus the Claude Code-only setup, hooks, and HUD | yes, every platform |
| `matt-loop` | `plugins/matt-loop-claude/` · `plugins/matt-loop-codex/` | matt-design + matt-auto + matt-fix + vendored Matt Pocock skills; one edition per platform | optional, needs weed-harness 9.2+ |
| `auto-loop` | `plugins/auto-loop-claude/` · `plugins/auto-loop-codex/` | autocode hypothesis-driven parallel code improvement loop with a live experiment board; one edition per platform | optional, needs weed-harness 9.6+ |

The split: **weed-harness is the loop runtime** (what every long delegated run
needs — a page the user can watch, one routing table, gates that make "done"
measurable), and each loop plugin is only its own graph (matt-auto's direct in-session
build from the spec, autocode's hypothesis frontier). External loops
(superpowers, graft, …), the [unlazy](https://github.com/Leonxlnx/unlazy)
skill and [pstack](https://github.com/michael-denyer/pstack-claude) are referenced,
not vendored: the installer ensures unlazy with `npx skills add Leonxlnx/unlazy -g`
and pstack as the native Claude Code / Codex plugin (its `poteto-mode` routing hook
set to `session hook: off` unless the user's sheet says otherwise), pinned to the
commit in [`pstack.lock.json`](pstack.lock.json). The `auto-update.sh` SessionStart
hook keeps unlazy, graft, superpowers, and the three plugins up to date once present,
and keeps pstack on the locked commit; a weekly
[workflow](.github/workflows/sync-pstack.yml) proposes lock bumps as PRs. pstack supplies `correct` and `no-comments` to
`matt-fix` and the loops' review step, and `statechart` to `pr-visual`.
`html-plan` is vendored unchanged from
[plannotator/effective-html](https://github.com/plannotator/effective-html) (MIT).

## Architecture — weed-harness 9.6.5

Snapshot: weed-harness 9.6.5 (2026-12-13).
The diagram and counts below describe that release; they are not live status indicators.

[![weed-harness architecture: two editions per loop share one view, rendered by the common runtime](docs/architecture.svg)](docs/architecture.svg)

### 1. Runtime and loops

The repository root **is the `weed-harness` plugin**. It owns the shared page
renderer, views, delivery helpers, model routing, and completion gates.
`matt-loop` and `auto-loop` each have separate Claude and Codex plugin roots,
because their agent orchestration and delivery capabilities differ.

autocode keeps **one shared `view.html`** for both editions (matt-auto has no
progress page; its result is the As-Is / To-Be page from `pr-visual`):

| Loop editions | Shared view | What it displays |
|---------------|-------------|------------------|
| `auto-loop-claude` + `auto-loop-codex` | [`loop-report/views/autocode/view.html`](skills/loop-report/views/autocode/view.html) | Hypotheses, experiments, metric trends and kept changes |

A fix in the shared view therefore reaches both editions of
the loop when their runtime installation is updated and the page regenerated.

### 2. Page pipeline

Loops write `<slug>.data.json`; the page implementation lives in the runtime.
[`render.py`](skills/loop-report/assets/render.py) checks the common data
contract and the selected view's sibling `validate.py`, then combines the
JSON, `shell.html`, and the selected `view.html` into one HTML page.
This separates loop execution from page presentation: changing graph layout
does not require duplicating changes in the two orchestration editions.

Claude uses its Artifact tool for delivery. On the other delivery route,
[`deliver.py`](skills/loop-report/assets/deliver.py) probes capabilities and
falls back from **system opener → local path**.
The selected route is kept stable for the run.

### 3. Repository layout

```text
skills/                               # repository root = weed-harness plugin
├── .claude-plugin/
│   ├── plugin.json                   # Claude runtime package manifest
│   └── marketplace.json              # Claude catalog → root + Claude loop roots
├── .codex-plugin/plugin.json          # Codex runtime package manifest
├── .agents/plugins/marketplace.json   # Codex catalog → root + Codex loop roots
├── skills/
│   ├── loop-report/assets/           # shell.html, render.py, deliver.py
│   ├── loop-report/views/autocode/   # autocode view.html + validator + reference
│   ├── model-routing/                # model / effort / review policies
│   ├── loop-gates/                   # completion evidence via upstream unlazy
│   ├── html-plan/                    # vendored plannotator/effective-html plan renderer (MIT)
│   ├── review-gate/                  # cross-model review loop node (verdict bound to HEAD)
│   ├── qa-gate/                      # behavioural QA node (re-runnable scenarios + evidence)
│   ├── rust-rewrite/                 # oracle-first rewrite or port of any codebase to Rust
│   └── setup/                        # Claude setup, hooks and HUD
├── plugins/
│   ├── matt-loop-claude/              # Claude orchestration + native manifest
│   ├── matt-loop-codex/               # Codex orchestration + native manifest
│   ├── auto-loop-claude/              # Claude experiments + native manifest
│   └── auto-loop-codex/               # Codex experiments + native manifest
├── scripts/                          # installer, checks (versions, words, removed names), skill safety scan, worktree-spawn
├── hooks/                            # Claude SessionStart update hook + the mod (register.tsx)
├── types/index.d.ts                  # the mod's $.state contract
├── commands/release.md               # release procedure
└── .github/workflows/                # CI, release and upstream sync
```

The three metadata directories serve different consumers: Claude's package
and catalog, Codex's package, and Codex's catalog. They point to shared
runtime files and the appropriate loop edition; they are not three runtime copies.

### 4. Distribution and updates

Two channels deliver the same source: native Claude/Codex marketplaces install
plugin packages; [`scripts/install.mjs`](scripts/install.mjs) copies selected skill
packs into the [six platform directories listed below](#where-skills-are-installed).
Choose one channel per platform to avoid duplicate discovery.

Once registered in Claude, the
[`SessionStart` update hook](hooks/auto-update.sh) refreshes supported existing
installs: Claude plugins, native Codex plugins, OpenCode through the installer,
and legacy Codex skill copies when native Codex plugins are absent. It also
maintains external graft, superpowers and unlazy dependencies, and re-pins pstack
when `pstack.lock.json` moves. This is a
Claude-triggered, best-effort update path, not a startup hook on all six platforms.
The daily upstream-sync workflow separately vendors Matt Pocock skills (after the
safety scan and `npm test` pass) into
both matt-loop editions; subsequent local updates bring those changes down.

### 5. Structural checks and word budgets

Run `npm test` before committing a release. At this snapshot it checks plugin
version agreement, skill word budgets, removed skill/agent names staying out of live files,
the skill safety scan of the vendored Matt Pocock skills
([`scripts/scan-skills.mjs`](scripts/scan-skills.mjs): remote scripts piped into a shell, uploads to
outside hosts, instructions to switch off safety checks), read-only design decisions, and
delivery behavior against a fake opener. [Push/PR CI](.github/workflows/test.yml) runs the
same `npm test`, then the view render fixture and strict YAML frontmatter. The daily
[upstream sync](.github/workflows/sync-mattpocock.yml) runs the scan and `npm test` on the
synced tree before it pushes, because a push made with `GITHUB_TOKEN` does not start CI.

| Skill / read chain | Words | Cap |
|--------------------|------:|----:|
| `model-routing` · `loop-gates` | 646 · 697 | 700 · 700 |
| `loop-report` · `pr-visual` · `matt-design` | 822 · 924 · 896 | 900 · 950 · 900 |
| Claude / Codex `matt-auto` | 665 / 696 | 700 |
| Claude / Codex `autocode` SKILL.md | 638 / 652 | 750 |
| `autocode` run (SKILL + `run.md`), Claude / Codex | 3,523 / 3,540 | 3,650 |
| `autocode` init (SKILL + `init.md`), Claude / Codex | 1,350 / 1,364 | 1,450 |
| Codex matt-auto read chain | 3,448 | 3,500 |

Counts come from [`scripts/check-words.mjs`](scripts/check-words.mjs), using
whitespace-separated words. The chain includes Codex `matt-auto`, its
[`ship.md`](plugins/matt-loop-codex/skills/matt-auto/references/ship.md),
`loop-report`, `model-routing`, and `loop-gates`. Long skills keep in `SKILL.md`
only what every invocation needs and move path-specific rules to `references/`
read on that path: autocode `init.md` / `run.md`, loop-report `data-contract.md` /
`deliver.md` / `view-interface.md`, pr-visual `codex-run.md`. Keep additions within
these budgets; lower a cap when a change earns it, never raise one.

The [release procedure](commands/release.md) synchronizes four runtime version
files: `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`,
`.claude-plugin/marketplace.json` (root and runtime entry), and `package.json`.
At this revision, [`check-versions.mjs`](scripts/check-versions.mjs) checks the
plugin manifests and Claude marketplace entries, **but does not check
`package.json`**. Keep that release requirement distinct from automated coverage.
It also checks each loop's declared weed-harness dependency (Claude manifest
`dependencies`: matt-loop `^9.2`, auto-loop `^9.6`) against every "weed-harness X.Y+"
sentence shipped for that loop and against the current weed-harness version. Codex
plugin manifests have no dependency field, so there the sentence is the only notice.
Against the base commit, it also fails when a Claude marketplace entry's listing
(or the marketplace's own fields) changed while its version stayed the same: Claude Code
2.1.340+ delivers listing edits only with a new version. [`check-frontmatter.mjs`](scripts/check-frontmatter.mjs)
keeps every skill, command and agent frontmatter under 64 KB (larger ones do not load)
and keeps `background: false` on the skills that talk with the user.

## Install (recommended): npx installer

One command installs skill packs to any combination of the supported
platforms. `weed-harness` is always installed (`setup` is Claude-only); the
loop plugins are opt-in.
Unless `--no-unlazy` is given, the installer also ensures the unlazy skill; unless
`--no-pstack` is given, it installs pstack for Claude Code and Codex at the commit in
`pstack.lock.json` (re-pinning an unpinned install) and prints the
`npx open-pstack --only …` line for the other platforms.

```bash
# Interactive: pick platforms, then pick plugins
npx github:weedmo/skills

# Everything, everywhere
npx github:weedmo/skills --yes

# Choose platforms and plugins explicitly
npx github:weedmo/skills --platforms claude-code,codex --plugins matt-loop,auto-loop

# Install every skill in OpenCode
npx github:weedmo/skills --platforms opencode --plugins all

# Preview without writing
npx github:weedmo/skills --yes --dry-run
```

### Where skills are installed

| Platform | Skill directory | Notes |
|----------|-----------------|-------|
| `claude-code` | `~/.claude/skills/` | Installs weed-harness, including Claude-only `setup`, plus selected loop plugins. If you already installed these via `/plugin install`, skip this platform to avoid duplicates. |
| `codex` | `~/.codex/skills/` | Native SKILL.md discovery. matt-loop supplies self-grilling `matt-design` (one `html-plan` page to confirm) and autonomous `matt-auto`. Restart Codex after install. |
| `opencode` | `~/.config/opencode/skills/` | Native SKILL.md discovery. Invalid underscores in skill IDs are normalized to hyphens. matt-loop also installs routing agents under `~/.config/opencode/agents/` and slash commands for every Matt Loop skill under `~/.config/opencode/command/`. |
| `gemini-cli` | `~/.gemini/skills/` | No native skill discovery — reference the skill files from `~/.gemini/GEMINI.md` yourself. |
| `antigravity` | `~/.antigravity/skills/` | Antigravity CLI (`agy`). Installs weed-harness's shared skills plus the shared PR skill (`pr-babysit`); auto-loop is skipped. Eligible Codex design implementation/support prioritizes the strongest Gemini with maximum supported thinking; exhausted quota falls back to Codex. |
| `agents` | `~/.agents/skills/` | Universal agent-skills directory, read by tools that follow the `~/.agents/skills` convention. Skip this platform if you installed the plugins natively via Claude/Codex to avoid duplicates. |

Re-running the installer overwrites installed skills with the latest versions,
so it doubles as an updater (`npx github:weedmo/skills --yes` pulls the current
main branch every time).

After installing on Claude Code, run `/setup` once to configure the statusLine
HUD and register the custom hooks (language-rule, auto-update).

## Install (alternative): native plugin systems

Every plugin is also installable through each CLI's own plugin system.

### Claude Code

```bash
/plugin marketplace add weedmo/skills

/plugin install weed-harness@weed-plugins   # shared loop runtime + Claude setup, hooks, HUD (required)
/plugin install matt-loop@weed-plugins      # optional
/plugin install auto-loop@weed-plugins      # optional
```

Installing matt-loop or auto-loop in Claude Code also installs weed-harness as a
declared dependency, and Claude Code disables the loop while the installed
weed-harness is outside its range.

Or via CLI: `claude plugin marketplace add https://github.com/weedmo/skills.git`
then `claude plugin install <name>@weed-plugins`.

### Codex

```bash
codex plugin marketplace add weedmo/skills

codex plugin add weed-harness@weed-plugins   # shared loop runtime (required by the loops)
codex plugin add matt-loop@weed-plugins      # optional
codex plugin add auto-loop@weed-plugins      # optional
```

Start a new Codex session so the packaged skills are discovered. Each package
carries `.codex-plugin/plugin.json` metadata, and the repo-local Codex
marketplace (`.agents/plugins/marketplace.json`) lists all three plugins.

opencode and gemini-cli have no compatible plugin marketplace — use the npx
installer for those.

### Herdr

Nothing here installs into Herdr itself: its terminals run the same agent CLIs,
so the native plugin installs above (Claude + Codex) and the npx installer for
the rest are all it needs. When the coordinator runs in an `hc` (herdr-core) terminal, the loops on both
Claude Code and Codex start their subagents as Herdr workers through the shared
`hc-workers` skill: hc templates generated from the role files, one visible tab
per run, reports as result files. Without `hc` they fall back to the platform's
own subagents. Pick ONE channel per platform — native
plugin install or npx copy — to avoid duplicate skill entries.

Current limitation: Claude-specific hook automation and slash-command behavior
ship only with the Claude plugin; on other platforms the skills act as
workflow guidance.

## Skills

### weed-harness (the shared loop runtime)

| Skill | Platforms | Description |
|-------|-----------|-------------|
| `loop-report` | all | Builds the live progress page of a delegated run from `assets/shell.html` + the loop's view (`views/autocode`) + a data JSON (`assets/render.py`), and delivers it with `assets/deliver.py` (`probe` / `publish` / `show`): the page opened once with the system opener, or the path — route kept stable per run; `npm test` runs its tests against a fake opener |
| `model-routing` | Codex · OpenCode · hc | Cost/time-efficient model and effort pairs, Astra question answering, independent review, dispatch, and escalation. Reference skill, never invoked standalone |
| `loop-gates` | all | How the delegated loops (pr-babysit, autocode, matt-auto's ship step) use the upstream unlazy skill so "done" is a measured verdict: a runnable GATES.md ledger per unit, coordinator-approved, re-verified with gate-check.mjs, a retry bound, and hc boundaries. Reference skill, never invoked standalone |
| `review-gate` | all | Cross-model review node for matt-auto, autocode, or any branch: one read-only, comment-only reviewer from the other family — Codex, or Claude for Codex-written code (models from `model-routing`'s `gate-route.mjs` rule table), with the repo rules read from the base branch — the writer triages and fixes, at most N cycles; `verdict.json` passes its unlazy gate only for the reviewed HEAD |
| `qa-gate` | all | Behavioural QA node for matt-auto, run in parallel with `review-gate`: acceptance criteria become re-runnable scenario scripts against the running app (Playwright / fetch / shell / `hc`), with evidence; judged criteria become manual gates; library-only work is N/A |
| `html-plan` | all | Vendored unchanged from [plannotator/effective-html](https://github.com/plannotator/effective-html) (MIT, see `skills/html-plan/UPSTREAM.md`): one self-contained HTML plan that keeps the source's commitments, order, dependencies, acceptance checks and open questions. `matt-design` renders its spec with it |
| `pr-visual` | all | As-Is / To-Be change-point page before every loop PR, built by one headless Codex run: each change point side by side (code at base and HEAD, what and why), flow diagrams, pstack statecharts for state changes a diagram or video cannot show, and for web changes the base/HEAD recordings inlined; shown as a Claude Artifact (Codex: `deliver.py`, else locally). The PR body gets text only — no videos or media on GitHub |
| `/setup` | Claude Code | Terminal UI + basic settings only: statusLine HUD, custom hooks (language-rule, auto-update) |
| `rust-rewrite` | all | Rewrite or port a codebase or hot path to Rust from any language (Python/PyO3, C/C++, Go, JS/TS, Java/Kotlin, C#): profile-picked targets, frozen oracle tests before porting, FFI boundary design, differential equivalence gate, and 1-thread vs N-thread release benchmarks fed back as numbers. An optional `fast-anything` loop covers a few hot pure functions when that CLI is available; rust-rewrite gates it does not cover still apply. |

#### The mod (Claude Code 2.1.287+)

`hooks/register.tsx` makes weed-harness a [Claude Code mod](https://code.claude.com/docs/en/plugins/mods/overview): a hooks module that runs inside Claude Code and can draw in the interface. It adds two things, both Claude Code-only; every other platform is untouched.

- **`/board`** — a pane beside the transcript showing the running loop from its `<slug>.data.json` (loop-report's common contract: state, current step, elapsed, blockers, gates, outcome). It follows the newest file under `.autocode/report/`, or the path given as `/board <path>`, polls it every 3 s while open, and opens by itself when a loop writes such a file. The Artifact page stays the shareable report; the pane is the in-terminal live view.
- **Guard** — a `tool.call` hook on Bash that refuses `git push --force` (not `--force-with-lease`), `git reset --hard`, `git clean -f`, `git checkout/restore -- .`, and `rm -rf` on `/`, `~`, `*`, `.` or `..`. The deny text tells the model to ask first; after the user confirms, `HARNESS_GUARD=off <command>` runs it.

`claude plugin validate .` and `claude plugin test .` (the tests in `hooks/register.test.tsx`) check the mod; `claude --plugin-dir .` runs the working copy in place of the installed one.

### matt-loop

Two editions share the same boundary: `matt-design` plans on its own and the user confirms;
`matt-auto --spec <path>` implements the confirmed spec directly in the session
itself, the way a plain request would: no tickets, log file, workers or progress
board. It builds the spec's steps in order, runs each step's verify commands, and
ends on the completion gates the spec lists in `## 완료 조건` (verification always;
review and QA by the other model family when listed). In ship mode it shows the
As-Is / To-Be page before the PR.

Typical flow: `$matt-design` grills the design itself (facts looked up, open choices
taken at the recommended answer as `가정`) → one HTML plan from the vendored
`html-plan` → the user confirms or corrects it → separately invoke
`$matt-auto --spec <path>`. An architecture page comes on request
(`references/visualize.md`). Bugs and `improve-codebase-architecture` candidates go
to `$matt-fix` instead.
Small work: `$matt-design --brief` writes a short confirmed brief (목표 · 수용 기준 ·
비목표) and matt-auto runs it as one step.
Confirming a design alone never starts implementation. Existing confirmed
`design-map: 1` specs remain accepted. When the build finds a better way to
reach the same outcome it takes it and notes it under `## 구현 메모` in the spec; a
change to acceptance, scope, an external interface or data meaning returns to the
user through matt-design.

| Skill | Description |
|-------|-------------|
| `matt-design` | Self-grilling loop on Matt Pocock's grilling method (plus domain modeling and module design): facts looked up, each open choice taken at its recommended answer and marked `가정`, then a local spec and one `html-plan` page the user confirms or corrects. On request it renders an architecture page. `--brief` writes a three-section spec for small work. |
| `matt-auto` | Confirmed spec → this session builds its steps in order and runs each step's verify commands → the completion gates the spec lists: verification on HEAD, then when listed pstack `no-comments` and `review-gate` (reviewer from the other family: Codex for a Claude session, Claude for Codex-written code; models from a rule table) and `qa-gate`, started together → optional PR with the `pr-visual` As-Is / To-Be page. No tickets, log file, workers or progress board. |
| `matt-fix` | Bug and codebase-improvement fixes: reproduce with `diagnosing-bugs`, prove the root cause, 2–4 options with one recommended, the user's pick fixed test-first, then pstack `correct` makes the mistake class impossible (check proved red on the pre-fix code), pstack `no-comments`, and one `review-gate` cycle. `--improve` starts from `improve-codebase-architecture`. |
| `pr-babysit` | Shepherd one open GitHub PR through CI and review with automatic model/effort routing on Codex and OpenCode (Claude Code uses the built-in `/ship` / `/steward`); also resolves an active merge/rebase conflict (`references/merge-conflicts.md`) |
| vendored Matt Pocock skills | Only the upstream skills a loop loads and follows: `grilling`, `domain-modeling`, `codebase-design` (matt-design), `tdd`, `pr` (matt-auto), `diagnosing-bugs`, `improve-codebase-architecture` (matt-fix), `writing-for-agents` |

The vendored skills come from
[mattpocock/skills](https://github.com/mattpocock/skills) and are auto-synced:
a daily GitHub Actions workflow (`sync-mattpocock.yml`) re-vendors them, bumps
the matt-loop patch version, and commits when upstream changed. The pinned
upstream commit lives in `plugins/matt-loop-codex/mattpocock.lock.json`; to sync
manually (both roots), run `bash plugins/matt-loop-codex/scripts/sync-upstream.sh`. On this
machine the `auto-update.sh` SessionStart hook then propagates every matt-loop
skill to `~/.codex/skills/`.

### auto-loop

Two editions as well: `plugins/auto-loop-claude` (in-session experimenters, plugin agents, Artifact board) and `plugins/auto-loop-codex` (hc placement, `model-routing`, `deliver.py`); both render loop-report's `views/autocode`.

| Skill | Description |
|-------|-------------|
| `/autocode` | Hypothesis-driven parallel code improvement loop (`init --spec <path>` replaces the interview and approval with a confirmed design spec): a strategist on the expensive tier proposes hypotheses, experimenters routed by difficulty (via `model-routing`) run them concurrently in worktrees, each within a fixed `experiment_minutes` budget, measurement stays serial; the run publishes a live experiment board (metric trend, frontier, experiment log with expected vs actual delta, turns and minutes, the strategist's prediction hit rate) through `loop-report`, terminates on unlazy gates per `loop-gates`, and collects the kept changes — one squash commit each with its measurement, on `autocode/<slug>` in its own worktree so the user's checkout never moves — into a PR against the branch it started from (`run --pr <base>` / `--no-pr`; never merged) |

## Docs

- `docs/skills-hooks-reference.html` — Notion-style reference of every skill and hook
- `docs/SKILL_MAP.md` — decision guide for picking the right skill/engine per task

## License

MIT
