# Review rules for weedmo/skills

Read by `review-gate` (from the base branch) and by Claude Code `/code-review`.
Report a broken rule on the `standards` axis; `npm test` checks the mechanical part.

## Layout

- Every procedure lives once in `runtime/skills`. Host differences are a sentence in
  that procedure, not a second copy. Regenerate the public entries with
  `node scripts/entries.mjs`.
- A skill that talks with the user carries `background: false`, and every skill,
  command and agent frontmatter stays under 64 KB (`scripts/check-frontmatter.mjs`).
- No model pinned in a procedure or role file: the user names models, else the session's
  model runs.

- `plugins/pstack` is generated (`scripts/pstack.mjs`); a hand edit there is a finding.

## Word budgets

- Caps in `scripts/check-words.mjs` are never raised. A skill near its cap moves
  path-specific text to `references/` instead of growing `SKILL.md`.

## Versions

- Do not bump versions in a PR; the Release workflow does it on merge
  (`scripts/next-version.mjs`). The one exception is a major version the user asked for.

## Things that do not come back

- Names a diet removed stay out of live files (`scripts/check-removed.mjs`).
- No `bin/` folder at the repository root: it is the weed-harness plugin root.
- No skill text that pipes a remote script into a shell, uploads local data to an
  outside host, or tells an agent to switch off a safety check (`scripts/scan-skills.mjs`).
- No secrets, tokens or machine-specific paths in committed files.
