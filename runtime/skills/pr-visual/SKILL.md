---
name: pr-visual
description: "As-Is / To-Be change-point page for every PR a loop opens, made by one headless Codex run: plain-language explanations of changed policies, behavior and impact, the As-Is / To-Be flow diagrams, pstack statecharts for state changes a diagram or video cannot show, and for web changes the base and HEAD recordings, all in one self-contained page shown as an Artifact before the PR. The PR body gets text only — no videos. Called by matt-auto and autocode right before `gh pr create`; also standalone as `pr-visual <base>` for any branch."
---

# pr-visual

A reviewer should understand the change from one page before reading the diff. Codex
builds a **change-point page** (`.pr-visual/<unit>/changes.html`) and the main session
shares an external link before the PR and shows an Artifact when available:

Use the [TDP-2094 review page](https://tdp-2094-pr-visual.weed363294.chatgpt.site/)
as the user-approved reference for the finished page's presentation. It requires
ChatGPT sign-in. Ground every policy explanation and recording in the current PR.

| Part | Content | When |
|---|---|---|
| Change points | The previous and new rule for the same case, and its practical effect | Always |
| Flow | As-Is and To-Be mermaid diagrams | A flow changed: loop/skill steps, CI, data or job pipelines, request paths, module wiring |
| Screen | Each web scenario recorded on `base` and on HEAD, inlined | A UI a person opens in a browser changed (qa-gate surface `web`) |
| State | As-Is and To-Be statecharts checked by pstack `statechart` (TLA+ → Mermaid), with the rules each side keeps or breaks | The change is in how something moves between states — a lifecycle, retries, a protocol, a race, modes that interact — so a flow diagram or a recording cannot show it; a fix whose bug is a path through states |

The PR gets **text only**: no videos, no images, no assets branch, no committed media.
Keep `.pr-visual/` out of git with `.git/info/exclude`.

## Who makes it

When `<model-routing>/scripts/codex-budget.mjs status` says `ok: false`, skip the run:
the main session writes `section.md` as text only and says `pr-visual: text-only (codex
near cap)`. Otherwise one headless Codex run builds the page, on either host; the loop's main session only
shows it and puts the text section in the PR body (purpose-loops D10). Recording logs,
code excerpts and diagram drafts stay out of the main session's context. From the
repository root (the Standard pair from model routing; `<host>` is the main session's,
`claude` or `codex`):

```
codex exec -m gpt-6.2-sol -c model_reasoning_effort=low -s workspace-write \
  -c sandbox_workspace_write.network_access=true -c approval_policy="never" \
  -o .pr-visual/<unit>/codex.md \
  "Follow <pr-visual>/SKILL.md and references/codex-run.md for base <base>, unit <unit>, spec <spec or none>,
   host <host>. Build .pr-visual/<unit>/changes.html and write the PR text to
   .pr-visual/<unit>/section.md. Do not commit, push, or open a PR." < /dev/null
```

`< /dev/null` matters: with an open stdin `codex exec` waits for more input and never
starts. Since Codex 0.174 exec follows the user's approvals and rejects any that
need a human, hence `approval_policy="never"`; the sandbox still bounds the run. Measured 2026-11-26 on a two-commit web fixture: about 70 s and 36k tokens for
two recordings, two diagrams and the section.

After the build, the main session publishes the finished page for the intended reviewers.
Use the team's configured HTTPS static host, or the connected Sites publishing workflow
with only a copy of `changes.html` as `dist/index.html`. Reuse the unit's deployment
when rebuilding. A shared Artifact URL can serve as the link if it opens outside the
host app. Verify the hosted page opens from a separate browser session with the
intended audience's access and shows this build. Open the URL when supported and
return it as a clickable link in chat and in the PR body alongside `section.md`.
If publishing or verification fails, report the specific failure and provide the
local page as a fallback. A filesystem path or localhost URL does not count as delivery.

Also show the Artifact where available (Claude Artifact tool or Codex
`python3 <loop-report>/assets/deliver.py publish --page .pr-visual/<unit>/changes.html`).
No `changes.html` → one re-run with the error appended; still none →
write `시각 보고: 생략 — <reason>` in the body and continue. The PR never waits on it.

## Inputs

- `base` — the PR base commit (matt-auto `<baseline>`, autocode `base_commit`, or `git merge-base origin/<base> HEAD`).
- `unit` — the same slug as qa-gate / review-gate.
- `spec` — optional; its `## 확정 구조` and the current-structure notes seed the diagrams.

## Steps (the Codex run)

Screen recordings, change points, flow diagrams, statecharts, the build and the PR text: [references/codex-run.md](references/codex-run.md). Only the Codex run reads it; the main session shows the page and pastes `section.md`.

## Report

One line on the progress board: `pr-visual: <n> change points · web <n> scenarios · flow <yes|no> · state <yes|no> (changes.html)`,
or the reason a part was skipped.

## Red flags

- Opening the PR before the page was shown.
- Videos, images or any media in the PR body, on GitHub, or on an extra branch; committing `.pr-visual/`.
- Change points that restate the file list, or a To-Be with no As-Is to compare against.
- Opening the page yourself on Codex instead of `deliver.py publish`.
- Recording, drafting explanations or drawing in the main session instead of handing it to the Codex run.
- Describing a video you did not watch the result of, or claiming a recording that failed.
- A statechart rule marked broken whose path was never replayed against the code, or
  As-Is and To-Be charts drawn with different labels or rules.
