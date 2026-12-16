# weed-harness 10.1.3

One plugin ships design, implementation, debugging and optimization workflows.
The marketplace and installer keep the name `weed-plugins` for existing users.

## Install

After v10 reaches the marketplace, choose one installation method per host.
For a local checkout, substitute its absolute path for `weedmo/skills` below.

### Claude Code

```text
/plugin marketplace add weedmo/skills
/plugin install weed-harness@weed-plugins
```

### Codex

```sh
codex plugin marketplace add weedmo/skills
codex plugin add weed-harness@weed-plugins
```

### File installation

Run `node scripts/install.mjs --platforms codex,claude-code --dry-run` to preview.
The installer also supports opencode, gemini-cli, antigravity and agents. It
copies procedures into a sibling weed-harness-runtime directory and installs
the selected host's entry points. Codex and OpenCode also receive routing roles.
The installer offers unlazy and pinned pstack by default. Use `--no-unlazy
--no-pstack` to skip those integrations. File installs include the local CLI
fallback and leave MCP configuration to the host.

## Migration from v9

Finish running loops first. Disable the previous matt-loop and auto-loop
packages when switching to v10. Update the marketplace and install the single
weed-harness entry. Restart the client and verify the five entries below.
Change namespace prefixes in saved prompts from matt-loop or auto-loop to
weed-harness. The underlying command names and confirmed specs stay the same.
Legacy installer selectors still parse and now install the unified bundle.
Back up old file installations before upgrading. The installer leaves unrelated
directories and old standalone method copies in place. Move obsolete copies
outside the skill search paths after checking for local edits.
To roll back, restore your backup or reinstall the previous three packages
from the prior release.

## Commands

| Entry | Purpose |
|---|---|
| matt-design | Prepare and confirm a spec, including performance and Rust porting choices |
| matt-auto | Implement the confirmed spec and run the requested gates |
| matt-fix | Reproduce a bug or investigate a structural improvement |
| autocode | Run controlled experiments and keep measured improvements |
| pair-loop | Loop two models you name: one implements and tests, the other verifies and reviews |
| setup (Claude) | Configure the HUD and opt-in hooks |
| pr-babysit (Codex) | Shepherd a PR to merge readiness. Claude uses its built-in steward |

All PR-producing workflows follow the [repository template policy](runtime/guide.md#pr).
No standalone PR template is installed.

## Runtime and MCP

Each host exposes only its generated entries in `adapters/<host>/skills`.
The shared procedures and their assets live in `runtime/skills`. Platform
differences live in `runtime/{claude,codex}/skills`. Root agents serve Claude.
Codex and OpenCode role files are under adapters. Run `node scripts/entries.mjs`
after editing a public procedure's frontmatter. Update vendored methods with
`bash scripts/sync-upstream.sh`. The lock records their source revision.

The native plugin starts one local stdio server using Node 18+. It accepts
JSON inputs and returns results without running project commands or publishing data.

| Tool | Input and output |
|---|---|
| compare_results | Baseline and candidate samples, lower or higher direction. Reports medians and signed improvement. A zero baseline has no percentage. |
| verify_equivalence | Two JSON fixture arrays. Returns mismatching indexes. |
| check_gates | Boolean verdicts. Returns failed indexes. |
| render_changes | Title, base, head and change points. Returns a preview using the shared PR renderer. |

Use the same runtime without MCP from the plugin root.

```sh
echo '{"baseline":[10,11,9],"candidate":[8,9,7],"direction":"lower"}' | node mcp/run.mjs compare_results
```

Run the actual tests and benchmarks in the project. Keep evidence with the
run. The existing Python report renderer and delivery scripts handle progress
pages, board updates and recordings.

## Development

Run `npm test` with Node 22+ and Python 3 from a Git checkout. To update all
version fields together run `node scripts/version.mjs X.Y.Z`. The release and
upstream sync workflows share this version writer.

### The mod (Claude Code 2.1.287+)

`adapters/claude/hooks/register.tsx` makes weed-harness a [Claude Code mod](https://code.claude.com/docs/en/plugins/mods/overview): a hooks module that runs inside Claude Code and can draw in the interface. It adds two things, both Claude Code-only; every other platform is untouched.

- **`/board`** — a pane beside the transcript showing the running loop from its `<slug>.data.json` (loop-report's common contract: state, current step, elapsed, blockers, gates, outcome). It follows the newest file under `.autocode/report/`, or the path given as `/board <path>`, polls it every 3 s while open, and opens by itself when a loop writes such a file. The Artifact page stays the shareable report; the pane is the in-terminal live view.
- **Guard** — a `tool.call` hook on Bash that refuses `git push --force` (not `--force-with-lease`), `git reset --hard`, `git clean -f`, `git checkout/restore -- .`, and `rm -rf` on `/`, `~`, `*`, `.` or `..`. The deny text tells the model to ask first; after the user confirms, `HARNESS_GUARD=off <command>` runs it.

`claude plugin validate .` and `claude plugin test .` (the tests in `adapters/claude/hooks/register.test.tsx`) check the mod; `claude --plugin-dir .` runs the working copy in place of the installed one.

## Docs

- `docs/skills-hooks-reference.html` — Notion-style reference of every skill and hook
- `docs/SKILL_MAP.md` — decision guide for picking the right skill/engine per task

## License

MIT
