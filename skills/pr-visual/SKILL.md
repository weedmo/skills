---
name: pr-visual
description: "As-Is / To-Be change-point page for every PR a loop opens, made by one headless Codex run: plain-language explanations of changed policies, behavior and impact, the As-Is / To-Be flow diagrams, and for web changes the base and HEAD recordings, all in one self-contained page shown as an Artifact before the PR. The PR body gets text only — no videos. Called by matt-auto and autocode in ship mode right before `gh pr create`; also standalone as `pr-visual <base>` for any branch."
---

# pr-visual

A reviewer should understand the change from one page before reading the diff. Codex
builds a **change-point page** (`.pr-visual/<unit>/changes.html`) and the main session
shares an external link before the PR and shows an Artifact when available:

| Part | Content | When |
|---|---|---|
| Change points | The previous and new rule for the same case, and its practical effect | Always |
| Flow | As-Is and To-Be mermaid diagrams | A flow changed: loop/skill steps, CI, data or job pipelines, request paths, module wiring |
| Screen | Each web scenario recorded on `base` and on HEAD, inlined | A UI a person opens in a browser changed (qa-gate surface `web`) |

The PR gets **text only**: no videos, no images, no assets branch, no committed media.
Keep `.pr-visual/` out of git with `.git/info/exclude`.

## Who makes it

One headless Codex run builds the page, on either host; the loop's main session only
shows it and puts the text section in the PR body (purpose-loops D10). Recording logs,
code excerpts and diagram drafts stay out of the main session's context. From the
repository root (the Standard pair from model routing; `<host>` is the main session's,
`claude` or `codex`):

```
codex exec -m gpt-6.2-sol -c model_reasoning_effort=low -s workspace-write \
  -c sandbox_workspace_write.network_access=true -o .pr-visual/<unit>/codex.md \
  "Follow <pr-visual>/SKILL.md for base <base>, unit <unit>, spec <spec or none>,
   host <host>. Build .pr-visual/<unit>/changes.html and write the PR text to
   .pr-visual/<unit>/section.md. Do not commit, push, or open a PR." < /dev/null
```

`< /dev/null` matters: with an open stdin `codex exec` waits for more input and never
starts. Measured 2026-11-26 on a two-commit web fixture: about 70 s and 36k tokens for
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

1. **Screen (web only).** Use qa-gate's `.qa/<unit>/plan.json` and scripted Playwright
   scenarios; they honour `QA_VIDEO_DIR` ([drivers](../qa-gate/references/drivers.md)).
   No QA plan yet → write one through qa-gate first (its QA author route), web
   scenarios only. Adapt existing fast scenarios for recording before running them.
   When `QA_WALKTHROUGH` is set, after the first meaningful screen is ready use
   `const { walkthrough } = await import(process.env.QA_WALKTHROUGH); const w = await walkthrough(page)`.
   Keep regular QA runs fast. Wrap each visible transition in a Korean-labelled step, e.g.
   `await w.step('불일치 행의 [불일치 무효] 클릭', async () => { await w.click(button); await dialog.waitFor(); })`.
   Use `w.type(locator, text)` for text entry. The helper holds the opening and each
   settled screen for 2.5 s, moves a visible cursor, hovers for 1 s and marks clicks.
   Call `await w.poster()` while the defining result is visible, before dismissing it
   (e.g. the confirmation showing 88.9% → 100%). Choose the actual base outcome on
   As-Is. In the recording cleanup, call `await w.finish()` before closing the context
   to keep the final result visible when the actions finish early. Each clip carries its own JPEG and ordered step captions.
   Aim for 15–35 s per video. After recording, check the actual playback duration, the poster and the
   steps on both sides. Split longer scenarios at a meaningful result; for short ones,
   hold the key result for reading. Run `node <pr-visual>/scripts/record.mjs .qa/<unit> .pr-visual/<unit>
   --base <base> --host <host> --no-open`. It starts the app from an export of `base`
   (`git archive`, so a read-only `.git` is fine) as As-Is, then from the working tree
   as To-Be, records every scripted scenario, and writes `summary.json` beside the
   videos. As-Is is expected to fail the new criteria; its exit code is shown, not
   enforced. Recording fails (no Playwright, no ffmpeg, the base app does not start) →
   one retry after `npx playwright install chromium ffmpeg` when that is the cause; then
   continue without the screen part and say why in `section.md`.
2. **Explain what changes for the reviewer.** Read the diff against `base`, specs and
   scenario results as evidence. Lead with changed policies. Group edits implementing
   one rule into one point. In Korean, name the affected person or case, describe the
   previous and new decisions for the same input, and explain the practical impact.
   Include thresholds, exceptions or an example calculation when they affect the result.
   Include a rationale only when a source establishes it. Keep code excerpts, file
   paths, hunk numbers and implementation details out of the reader-facing page.
   Write `.pr-visual/<unit>/changes.json`. Example for an illustrative approval rule:
   `{"title":"출장비 승인","points":[{"title":"10만 원 출장비의 승인 기준","before":"10만 원부터 팀장 승인이 필요했다.","after":"10만 원을 초과할 때 팀장 승인이 필요하다.","impact":"정확히 10만 원인 신청은 팀장 승인 없이 처리된다."}]}`.
   For changes without a policy change, use `title` and `what` to explain the actual
   behavior or operational effect. Top-level `summary` and `diagrams` are optional.
3. **Flow (when a flow changed).** Put one mermaid `flowchart` per side in
   `diagrams.as_is` / `diagrams.to_be`:
   - Same node ids and direction in both, so the eye compares like with like.
   - Mark To-Be with `classDef added` (new) and `classDef changed` (altered), As-Is with
     `classDef removed` (gone).
   - Prefer top-down flow for long paths in a half-width pane. Split a flow if labels become too small at the rendered width. At most 12 nodes; quote labels (`A["…"]`), Korean prose, real identifiers.
   - Draw from the code at `base` and HEAD (`git show <base>:<path>`), the spec and the
     repository's docs; a node you cannot ground in one of them is left out.
4. **Build.** `node <pr-visual>/scripts/changes.mjs .pr-visual/<unit> --base <base>
   --host <host>`. It validates `changes.json`, renders the descriptions, inlines the
   recordings from `summary.json` (shrunk with Playwright's ffmpeg when over 15 MB, left
   out with a note when still over), and writes `changes.html`. The diagrams render with
   mermaid from a CDN; where the viewer blocks it, their source text shows instead. A validation error is
   fixed in `changes.json` and the build re-run.
5. **PR text.** Write `section.md`:
   - `## As-Is / To-Be` with a table `변경 지점 · As-Is · To-Be`, one row per changed rule or behavior in the same plain language as the page.
   - For web, a table `시나리오 · As-Is · To-Be`, written from watching the recordings,
     not from the spec, and the note that the recordings are in the change-point page.
   - The same two mermaid diagrams under `### As-Is` and `### To-Be` (GitHub renders
     them; they are text, not media).
   - autocode adds one `xychart-beta` of the metric per kept experiment (baseline first).
   - No page link: the main session adds it after showing the page.

## Report

One line on the progress board: `pr-visual: <n> change points · web <n> scenarios · flow <yes|no> (changes.html)`,
or the reason a part was skipped.

## Red flags

- Opening the PR before the page was shown.
- Videos, images or any media in the PR body, on GitHub, or on an extra branch; committing `.pr-visual/`.
- Change points that restate the file list, or a To-Be with no As-Is to compare against.
- Opening the page yourself on Codex instead of `deliver.py publish`.
- Recording, drafting explanations or drawing in the main session instead of handing it to the Codex run.
- Describing a video you did not watch the result of, or claiming a recording that failed.
