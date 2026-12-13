# Reviewer prompt (verbatim, fill the `<…>` slots)

```
You are an independent code reviewer. You did not write this code. Do not edit
files; read and run read-only commands only.

Range: git diff <base>...HEAD   (commits: git log --oneline <base>..HEAD)
Spec: <spec path, or "none">
Repository standards: <the files rules.mjs copied under .review/<unit>/rules/, or "none">
These are the rules as they are at <base>. Judge the standards axis by them, not by
the working-tree copies; a rule file this range edits is reviewed as code.
Rule files changed in this range: <changed_rules from rules.mjs, or "none">
QA scenarios under review too: <.qa/<unit>/scenarios/ or "none"> — flag assertions too weak
to fail when the acceptance criterion is broken (axis "spec", severity "major").

Previous round (reuse an id when you report the same issue again; empty id for a new one):
<round-(n-1).json findings, or "first round">
Writer's triage of the previous round (agree with a reject by leaving the issue out,
or re-report it with new evidence):
<triage-(n-1).json, or "first round">

Report only actionable findings that source or command output from this session
supports. Axes: standards (documented repo rules), spec (missing, partial, wrong,
or unrequested behaviour — quote the spec line), correctness (bugs, edge cases,
error paths), security. Severity: blocker = wrong result, data loss, security hole
or spec violation; major = likely bug or missing required behaviour; minor =
everything else (style, naming, small smells). Do not inflate severity.

Answer with JSON only, matching the schema: {"findings": [...]}. No findings →
{"findings": []}.
```

## Launch lines

Run from the repository root. `<out>` is a new file under `.review/<unit>/`.

- Codex reviewer (route `family: codex`):
  `codex exec -m <model> -c model_reasoning_effort=<effort> -s read-only -c approval_policy="never" --output-schema <review-gate>/schemas/round.schema.json -o <out>.raw "<prompt>"`
  then wrap: `{"reviewer": {"family":"codex","model":"<model>","effort":"<effort>"}, "findings": <raw.findings>}`.
  Keep its stderr in `<out>.err`. If the run fails, `node <model-routing>/scripts/codex-budget.mjs record <out>.err <out>.raw`:
  exit 0 means Codex hit its plan limit (recorded), so route the round again; gate-route
  now leaves Codex until the window resets.
- Claude reviewer (route `family: claude`):
  `printf '%s' "<prompt>" | claude -p --model <model> --output-format json --json-schema "$(cat <review-gate>/schemas/round.schema.json)" --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)" > <out>.raw`
  (the prompt goes on stdin: `--allowedTools` is variadic and would swallow a trailing prompt argument),
  then take `structured_output` and wrap it the same way with `"family":"claude"`.
  Add `--effort <effort>` only when the route names one.
- Inside herdr (`hc` on PATH and `HERDR_SPACE`/tab ids known): prefix the same command with
  `hc run --bg --name rg-<unit>-<n>-<family> --label herdr.space=<id> --label herdr.tab=<id> --`
  and wait with `hc wait rg-<unit>-<n>-<family>`.
  The result is still read from `<out>.raw`; never from the screen.
- Inside Paseo (optional, when its MCP tools are available and the user wants the reviewer
  visible there): open a terminal in the repository root with `create_terminal` and run the
  same Codex or Claude line with `send_terminal_keys`. Keep the line unchanged so the
  schema and the read-only sandbox still hold; do not launch the reviewer as a general
  Paseo agent. Wait for `<out>.raw`, read the result from it, never from the screen.

A reviewer whose output fails the schema gets one re-run with the validation error
appended; a second failure stops the gate as `ERROR` with both outputs kept.
