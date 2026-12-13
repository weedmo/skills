# Review rules for weedmo/skills

Read by `review-gate` (from the base branch) and by Claude Code `/code-review`.
Report a broken rule on the `standards` axis; `npm test` checks the mechanical part.

## Two editions stay in step

- A behaviour change to a loop skill lands in both editions in the same PR:
  `plugins/matt-loop-claude` with `plugins/matt-loop-codex`, `plugins/auto-loop-claude`
  with `plugins/auto-loop-codex`. A deliberate difference (Claude uses the built-in
  `/steward`, so `pr-babysit` ships only in the Codex edition) is named in the PR.
- `matt-fix`, `matt-design` and its `references/spec-contract.md` are
  byte-identical in both editions (`scripts/check-words.mjs`).
- Vendored Matt Pocock skills change only through `sync-upstream.sh`, never by hand.
- A skill that talks with the user carries `background: false`, and every skill,
  command and agent frontmatter stays under 64 KB (`scripts/check-frontmatter.mjs`).

## Word budgets

- Caps in `scripts/check-words.mjs` are never raised. A skill near its cap moves
  path-specific text to `references/` instead of growing `SKILL.md`.
- The README's word-count table matches the new counts when they change.

## Versions agree

- Every changed plugin is bumped once per PR, in all of its manifests and the
  marketplace entry (`scripts/check-versions.mjs`): weed-harness in
  `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, both marketplace fields
  and `package.json`; matt-loop and auto-loop in both editions.
- A weed-harness bump also updates the stamp in `docs/skills-hooks-reference.html` and
  the README architecture heading.
- A "Requires weed-harness X+" sentence agrees with the plugin's declared dependency.
- A changed marketplace entry (description, tags, category, source) comes with that
  plugin's version bump, or Claude Code users never see it (`scripts/check-versions.mjs`).

## Things that do not come back

- Names a diet removed stay out of live files (`scripts/check-removed.mjs`).
- No `bin/` folder at the repository root: it is the weed-harness plugin root.
- No skill text that pipes a remote script into a shell, uploads local data to an
  outside host, or tells an agent to switch off a safety check (`scripts/scan-skills.mjs`).
- No secrets, tokens or machine-specific paths in committed files.
