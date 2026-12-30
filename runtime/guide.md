# Harness guide

Resolve an internal `$name` or `/name` reference by reading `skills/<name>/SKILL.md`
relative to this file when that step is reached. Scripts, views and assets live
beside that document. Use the same rule in nested references. The public commands
design, teach-me, pair-loop, rsi-loop, fix-anything, zoom-out and setup (Claude only)
belong to weed-harness. pstack is a separate plugin in the same marketplace.

## PR

Before composing or editing a PR, inspect the target repository's applicable
AGENTS.md, CLAUDE.md, CONTRIBUTING and PR instructions. Look for a case-insensitive
PULL_REQUEST_TEMPLATE file or PULL_REQUEST_TEMPLATE/ directory in .github/,
the root and docs/ on the target repository's default branch. Use the explicitly
selected template, otherwise the repo default or the unique applicable template.
Ask if multiple choices remain ambiguous. Preserve headings, required fields,
comments, language and checklist order. Fill in measured results, links and
remaining risks where they fit. Check only verified items. Keep existing author
content when updating. Use the completed body for creation, including with ship.
Only when no template applies, summarize changes, verification and risks.
Repository instructions take precedence over generic formatting here and in the procedures.
