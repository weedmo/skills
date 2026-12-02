# The Codex run

Read by the headless Codex run that builds the page, after SKILL.md. `<pr-visual>` is the skill directory.

## Steps

1. **Screen (web only).** Use qa-gate's `.qa/<unit>/plan.json` and scripted Playwright
   scenarios; they honour `QA_VIDEO_DIR` ([drivers](../../qa-gate/references/drivers.md)).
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
   behavior or operational effect. Top-level `summary`, `diagrams` and `states` (step 3b) are optional.
3. **Flow (when a flow changed).** Put one mermaid `flowchart` per side in
   `diagrams.as_is` / `diagrams.to_be`:
   - Same node ids and direction in both, so the eye compares like with like.
   - Mark To-Be with `classDef added` (new) and `classDef changed` (altered), As-Is with
     `classDef removed` (gone).
   - Prefer top-down flow for long paths in a half-width pane. Split a flow if labels become too small at the rendered width. At most 12 nodes; quote labels (`A["…"]`), Korean prose, real identifiers.
   - Draw from the code at `base` and HEAD (`git show <base>:<path>`), the spec and the
     repository's docs; a node you cannot ground in one of them is left out.
3b. **State (when the change is a state change).** Use pstack's `statechart` skill
   (`<statechart>` = its directory: `find -L "${CODEX_HOME:-$HOME/.codex}/plugins" "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins" ~/.agents/skills -path '*/statechart/scripts/statechart' 2>/dev/null | head -1`, two levels up).
   Write one TLA+ model of the behavior at `base` and one at HEAD in
   `.pr-visual/<unit>/state/{as-is,to-be}/`, grounded in `git show <base>:<path>` and
   the working tree. Both models share the same INVARIANTs — the rules the reviewer
   decides on, in Korean in the view's words — and the same view module, so both charts
   use the same labels. Run `<statechart>/scripts/statechart SPEC.tla --config SPEC.cfg
   --view view.ts --out <side>/out-<n>` for each side, a new `<n>` per run (it refuses
   a non-empty folder); the first run needs the network for TLC. No `chart.mmd`
   (over 500 states) → make the model smaller. Put each `chart.mmd` text in `states.as_is` / `states.to_be`, and one
   `states.rules` entry per rule: `{"rule":"한 주문은 한 번만 결제된다","as_is":"깨짐: 결제 중 재시도 → 이중 결제 (경로 3단계)","to_be":"지킴"}`.
   A broken rule is reported only after its path replays against the code of its side
   (`base` for As-Is, HEAD for To-Be) as a test or repro; when it does not replay,
   fix that side's model. pstack missing, or TLC
   does not start → skip this part and say why in `section.md`.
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
   - When step 3b ran, `### 상태 전이 As-Is` / `### 상태 전이 To-Be` with the two
     `stateDiagram` blocks and the rule table `규칙 · As-Is · To-Be`.
   - autocode adds one `xychart-beta` of the metric per kept experiment (baseline first).
   - No page link: the main session adds it after showing the page.
