---
name: loop-report
description: "Builds and delivers the live progress page of a long-running delegated loop (autocode, and any loop that runs for minutes to hours on the user's behalf) — one self-contained HTML the user can read while the loop runs and keep afterwards. The build is `assets/render.py` over `assets/shell.html` plus the calling loop's view; the delivery is `assets/deliver.py` (the page opened once with the system opener, or the path), which keeps the route stable for the whole run. The loops' own views ship here too: `views/autocode` (the experiment board, with autocode's templates). Callers run those two scripts and relay the answer; they never open the page themselves. Called by autocode; `deliver.py` also delivers other pages (pr-visual, matt-design's design page). Do not trigger standalone."
---

# Loop report (the shared progress page)

A delegated loop runs unattended for a long time. Two things make that bearable for the person who delegated it: they can see where it is without opening a terminal, and the page they are looking at keeps updating. This skill owns both — the page and how it reaches the user — for every loop in this harness, so no loop grows its own copy.

The loop owns its *graph* (autocode's hypothesis frontier and metric trend). This skill owns everything around it: the design system, the 진행 상황 header with percent, elapsed time and ETA, blockers, the 결과 panel measured from git, the auto-refresh poll, the theme toggle, the modal — and the delivery.

## Two scripts, two verbs

Both live in `assets/` next to this file. `<this skill's dir>` is the directory holding this SKILL.md: `~/.codex/skills/loop-report` under the npx installer on Codex, the installed weed-harness plugin's `skills/loop-report` on Claude Code or a native Codex plugin install, `~/.agents/skills/loop-report` for the `agents` platform.

**Build** — the caller writes its data JSON next to the page and names its view:

```
python3 <this skill's dir>/assets/render.py \
  --data <dir>/<slug>.data.json --out <dir>/<slug>.html \
  --view <this skill's dir>/views/<loop>/view.html
```

The script validates the common contract below, then the view's own `validate.py`, and refuses to write a page that would render wrong — so a regeneration is "edit the JSON, rerun the script". Never splice the shell or a view by hand (no `cp` + `sed`/`perl`): a hand-rolled substitution silently ate 30 KB of the shell in testing. Never edit the shell's or a view's CSS/JS. If `python3` is missing, say so and stop.

**Deliver** — after every build. Which way depends on the platform:

- **Claude Code** — publish the page with the **Artifact tool** on the same file path every time (same path, same URL; favicon on the first publish only) and relay the URL. No probe, no `deliver.py`; without the Artifact tool the page is a path, said once. The weed-harness mod's `/board` pane reads the same `<slug>.data.json` in the terminal (it opens by itself when the file is written under `.autocode/report/`); nothing to run for it, and it never replaces the Artifact publish.
- **Codex, OpenCode** — `deliver.py`, below.


```
python3 <this skill's dir>/assets/deliver.py probe   --page <dir>/<slug>.html
python3 <this skill's dir>/assets/deliver.py publish --page <dir>/<slug>.html
python3 <this skill's dir>/assets/deliver.py show    --page <dir>/<slug>.html
```

Its verbs, the one-line JSON answer, the opener fallbacks and `delivery.json` are in [references/deliver.md](references/deliver.md); read it before the first `probe`.

Loops that call these scripts require weed-harness ≥ 3.1 (the version that ships `deliver.py`); when the script is missing, say `weed-harness 3.1 required: deliver.py missing` once and hand over the rendered path.

## Common data contract

`title`, `slug`, `generated`, `summary`, `progress` (state, `updated` from the clock, `startedAt`, `current`, `blockers` with a checkable `detail`) and, on the final regeneration only, `outcome` (files from `git diff --numstat`). The JSON and its rules are in [references/data-contract.md](references/data-contract.md); read it before a loop's first build. Human-facing strings are Korean.

## The loops' views

| View | Loop | Beside the view |
|---|---|---|
| `views/autocode/` | autocode | `reference.md` — interview fields, `program.md` / `state.json` templates, hypothesis schema, verbatim prompts, commit and summary templates, board data |

The loop reads only the section its step names. The folder also holds `view.html` and the `validate.py` that `render.py` loads from the view's directory.

## The view interface

Writing a new loop view: read [references/view-interface.md](references/view-interface.md).

## Red flags

- Building the page with `cp` + `sed`/`perl`, or editing the shell's or a view's CSS/JS → the scripts exist because those shortcuts shipped broken pages.
- Opening the page yourself from a loop instead of `deliver.py publish` → a new window on every regeneration; the script owns the route and `delivery.json`.
- Skipping `publish` after a regeneration, or skipping the page because opening failed → the local HTML is still the report when nothing could open it.
- `progress.updated` from memory, `state` left at `running` on the final page, `outcome` line counts not from `git diff --numstat`, a blocker with a vague `detail` → each one makes the page lie in a way the reader cannot see.
