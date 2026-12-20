# weed-harness

Five skills for working with AI coding agents in Claude Code and Codex.

| Skill | What it does |
|---|---|
| `design` | Plans on its own, writes a spec, and asks you once to confirm. Text by default; `--html` draws it. |
| `teach-me` | Explains something as one page with diagrams that build up step by step. |
| `pair-loop` | A model you name builds; this session reviews against a goal, up to 10 rounds. |
| `rsi-loop` | Runs measured experiments on any number a command prints and keeps what helps. |
| `fix-anything` | Reproduces a bug, proves the cause, fixes it, and makes it impossible to repeat. |
| `zoom-out` | Steps back from a whole project, finds what you actually want, and proposes a much simpler version with proof. Runs only when called. |

Claude Code also gets `setup` (status line and hooks); Codex gets `pr-babysit`.
Use `design` → `pair-loop` for builds. For measured work, start directly with a goal or use a confirmed design.

```text
/rsi-loop "Reduce API p95 below 120 ms without changing responses"
/rsi-loop "Reduce bundle size" 15 --parallel 3
```

The session recommends a count upfront and defaults to 10 hypotheses. It delegates each change and its verification to separate agents. Independent tests can overlap (default 2, maximum 4). Each result informs the next hypothesis, even outside the initial plan. Direct goals keep changes locally. Use `rsi-loop status` or `rsi-loop resume` for the current run.

## Install

```text
# Claude Code
/plugin marketplace add weedmo/skills
/plugin install weed-harness@weed-plugins

# Codex
codex plugin marketplace add weedmo/skills
codex plugin add weed-harness@weed-plugins
```

Run `/weed-harness:setup` once in Claude Code. Its SessionStart hook keeps every PC on
the latest release, keeps pstack on the pinned commit, and installs unlazy and graft.

## Releases

Every merge to main is a release; nobody bumps versions by hand.

- **major**: the way the harness works changed. Only when you ask (`/release --major`).
- **minor**: a new skill was added.
- **patch**: everything else, refactors included.

`scripts/next-version.mjs` decides; `.github/workflows/release.yml` tags and publishes.
Every past tag was renumbered under these rules; [docs/history.md](docs/history.md)
maps the old numbers to the new ones.

## Layout

- `runtime/skills/<name>/` — every procedure, once. `adapters/<host>/skills/` holds
  generated entry stubs (`node scripts/entries.mjs`).
- `agents/` — the rsi-loop roles (experimenters and independent tester). No model is pinned.
- `mcp/` — a local stdio server with `compare_results`, `verify_equivalence` and
  `check_gates` for rsi-loop's measurements.
- `hooks/` — the SessionStart and language hooks; `adapters/claude/hooks/` — the
  Claude Code mod (`/board` pane, destructive-command guard).

## Development

`npm test` (Node 22+, Python 3). Vendored Matt Pocock skills change only through
`bash scripts/sync-upstream.sh`. Review rules are in `REVIEW.md`.

## License

MIT
