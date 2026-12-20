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
`<model>` and `<effort>` are the ones the user named; with none named, leave `-m` /
`--model` and the effort flag out so the CLI uses its own default.

- Codex reviewer:
  `codex exec -m <model> -c model_reasoning_effort=<effort> -s read-only -c approval_policy="never" --output-schema <review-gate>/schemas/round.schema.json -o <out>.raw - < <prompt file> 2> <out>.err`
  then wrap: `{"reviewer": {"family":"codex","model":"<model>","effort":"<effort>"}, "findings": <raw.findings>}`.
- Claude reviewer:
  `claude -p --model <model> --output-format json --json-schema "$(cat <review-gate>/schemas/round.schema.json)" --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)" < <prompt file> > <out>.raw 2> <out>.err`
  then take `structured_output` and wrap it the same way with `"family":"claude"`.

A reviewer whose output fails the schema gets one re-run with the validation error
appended; a second failure stops the gate as `ERROR` with both outputs kept.
