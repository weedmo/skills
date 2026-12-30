# Codex mapping for the kept pstack skills

The skills are written in Claude Code tool names. On Codex:

| In a skill | On Codex |
| --- | --- |
| `Agent`, with or without `subagent_type` | `spawn_agent`; parallel agents are several calls in one response. Without dispatch, do the work as a labelled sequential pass and say so. |
| `subagent_type: "pstack:comment-sicko"` | `spawn_agent` told to read [`agents/comment-sicko.md`](agents/comment-sicko.md) in full first, with fresh context (`fork_context: false` or `fork_turns: "none"`, whichever the schema has). |
| `model`, `effort` | `model` and `reasoning_effort`, only when the spawn schema has them. Claude model names do not resolve: leave `model` out to use the session's model. For `session` effort, leave `reasoning_effort` out. |
| `/name` or the **name** skill | `$pstack:name`. A `principle-*` skill may be missing from the list: read `../../principle-<title>/SKILL.md` from this folder. |
| `AskUserQuestion` | `request_user_input` when available, else ask in plain text and wait. |
| `loop` | No equivalent. Re-check within the turn while your own work can change the result; otherwise report the last state and stop. |
| `run` | Run the app through `shell` and look at the real output. |

## Per-skill notes

- **recall**: search `${CODEX_HOME:-~/.codex}/sessions/` and `archived_sessions/`, not the
  Claude projects directory, and skip `claude-project-dir.mjs`. The first line of each
  rollout is a `session_meta` record: keep only those whose `payload.cwd` is this
  workspace or one of its worktrees. Messages are `response_item` records with
  `payload.type` `message`; skip the `developer` role. Read `.jsonl.zst` with `zstd -dc`.
- **why**: take the available sources from the MCP tools this session exposes, not from
  `.mcp.json`.
