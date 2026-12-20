# Harness guide

Resolve an internal `$name` or `/name` reference by reading `skills/<name>/SKILL.md`
relative to this file when that step is reached. Scripts, views and assets live
beside that document. Use the same rule in nested references. The public commands
design, teach-me, pair-loop, auto-loop, fix-anything, zoom-out and the platform-specific setup (Claude)
or pr-babysit (Codex) belong to weed-harness. Retain external tools such as pstack
and unlazy. Claude uses its built-in steward for PR monitoring.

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
For a text-only change preview, render_changes takes title, base, head and change points.
Repository instructions take precedence over generic formatting here and in the procedures.

## Measurements

For Rust ports and auto-loop runs, run the project's existing checks locally.
Use the bundled compare_results tool on comparable repeated measurements with
the same unit and direction. Use verify_equivalence for paired JSON fixture
outputs and check_gates for recorded boolean verdicts. Keep the original logs
and apply the spec's gates. A comparison alone never proves a gate passed.
When MCP is unavailable use the same functions via node mcp/run.mjs TOOL
from the plugin root with JSON on stdin, or compare the evidence directly.
