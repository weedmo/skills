# matt-loop (Claude Code package)

The Claude Code root of the **matt loop**. `.claude-plugin/plugin.json` lists `skills/` and `agents/`.

- `skills/matt-auto` — the Claude Code edition of the conductor: this session implements each ticket in order and verifies it itself; `$qa-gate` and `$review-gate` run in parallel on Codex with at most two fix cycles; in ship mode `$pr-visual` shows the As-Is / To-Be page as an Artifact before the PR and the built-in `/steward` watch shepherds it. No workers, delegate or progress page. Design comes from `$matt-design` in its own session; `--confirm` adds the only gate.
- `skills/matt-fix` — the fix loop: reproduce and root-cause with `$diagnosing-bugs`, 2–4 options with one recommended, the user's pick fixed test-first, then pstack `correct` (the mistake class made impossible, proved red on the pre-fix code), pstack `no-comments`, and `$review-gate`; `--improve` applies an `$improve-codebase-architecture` candidate the same way. The same file ships in `../matt-loop-codex` and `npm test` fails when the copies differ.
- No `pr-babysit` here: Claude Code ships `/ship` (open, review, watch) and `/steward` (watch an open PR), which cover CI fixes, merge conflicts, and review replies. The Codex edition keeps `pr-babysit`.
- `skills/matt-design` — the plan session: it grills the design on its own and hands back one `$html-plan` page to confirm; `references/visualize.md` draws an architecture page on request.
- `agents/` — `matt-loop:matt-default` (opus / medium) and `matt-loop:matt-deep` (fable / high); each fixes model and effort.
- The remaining skill directories are vendored from [mattpocock/skills](https://github.com/mattpocock/skills) by `../matt-loop-codex/scripts/sync-upstream.sh` (this root skips `code-review`; the built-in `/code-review` is used instead). Do not hand-edit them.
- Requires weed-harness 9.2+ (`html-plan`, `qa-gate`, `review-gate`, `pr-visual`, `loop-gates`). Never reads `model-routing` or runs `deliver.py`.
