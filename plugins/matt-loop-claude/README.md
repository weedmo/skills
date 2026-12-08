# matt-loop (Claude Code package)

The Claude Code root of the **matt loop**. `.claude-plugin/plugin.json` lists `skills/` and `agents/`.

- `skills/matt-auto` — the Claude Code edition: this session implements the confirmed spec directly, step by step, running each step's verify commands, and ends on the completion gates the spec lists (`$review-gate` and `$qa-gate` on Codex when listed); in ship mode (`references/ship.md`) `$pr-visual` shows the As-Is / To-Be page as an Artifact before the PR and the built-in `/steward` watch shepherds it. No tickets, log file, workers or progress board. Design comes from `$matt-design` in its own session.
- `skills/matt-fix` — the fix loop: reproduce and root-cause with `$diagnosing-bugs`, 2–4 options with one recommended, the user's pick fixed test-first, then pstack `correct` (the mistake class made impossible, proved red on the pre-fix code), pstack `no-comments`, and `$review-gate`; `--improve` applies an `$improve-codebase-architecture` candidate the same way. The same file ships in `../matt-loop-codex` and `npm test` fails when the copies differ.
- No `pr-babysit` here: Claude Code ships `/ship` (open, review, watch) and `/steward` (watch an open PR), which cover CI fixes, merge conflicts, and review replies. The Codex edition keeps `pr-babysit`.
- `skills/matt-design` — the plan session: it grills the design on its own and hands back one `$html-plan` page to confirm; `references/visualize.md` draws an architecture page on request.
- `agents/` — `matt-loop:matt-default` (opus / medium) and `matt-loop:matt-deep` (fable / high); each fixes model and effort.
- The remaining skill directories are vendored from [mattpocock/skills](https://github.com/mattpocock/skills) by `../matt-loop-codex/scripts/sync-upstream.sh` Do not hand-edit them.
- Requires weed-harness 9.2+ (`html-plan`, `qa-gate`, `review-gate`, `pr-visual`, `loop-gates`). Never reads `model-routing` or runs `deliver.py`.
