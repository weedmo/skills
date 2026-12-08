# Confirmed design handoff

The spec must stand alone in another session. Prose and labels are Korean;
real code identifiers and commands retain their spelling. New specs use this
shape (replace examples with the actual design):

```yaml
---
matt-design: 1
slug: feature-name
revision: 1
kind: feature
loop: matt-auto
status: draft
artifact: none
---
```

- `status`: `draft` until the user confirms the current content; then `confirmed`.
- `revision`: increment for design changes; record confirmation of that revision.
- `kind` names the purpose (purpose-loops):
  - `feature` — build a capability; `loop: matt-auto`.
  - `optimize` — make a measured number better, Rust ports included; `loop: autocode`,
    or `loop: matt-auto` with optional `followup: autocode`.
  - `research` — autoresearch-style experiments against a fixed evaluation;
    `loop: autocode`.
- `optimize` and `research` include `metric` with `name`, `command` (last line one
  number), `direction` (`lower` / `higher`), `target`, `target_files`, `guard`,
  and `forbidden`. For `research`, `forbidden` lists the evaluation script and its
  data, and `command` runs one experiment within a fixed budget (time or steps), so
  results compare. A Rust port fills these from `$rust-rewrite` steps 1–3: `command`
  is its benchmark, `guard` its differential harness, `forbidden` the frozen corpus
  and tests. The command is `$autocode init --spec <path>`; confirming this spec
  still does not launch that loop.
- `artifact`: the HTML plan (`reports/<slug>-plan.html`), or `none` for a brief or
  when no plan page could be rendered.

Required sections:

- `## 큰 틀`: the problem, solution, constraints, and enough context for a fresh agent.
- `## 목표` and `## 비목표`: user outcomes/stories and explicit scope boundaries.
- `## 확정 구조`: proposed structure while draft, final structure when confirmed;
  interfaces and data ownership, with a small diagram when useful.
- `## 결정`: stable D-id · question · choice · rationale · status — `확정` (the user
  decided), `가정` (the self-grill's recommendation, awaiting confirmation) or `열림`
  (open). A confirmed spec has only `확정` rows.
- `## 검토 로그`: questions/critiques, evidence, user corrections, and their effects.
- `## 수용 기준`: externally observable outcomes the implementation must satisfy.
- `## 구현 순서`: ordered steps tagged `[deep]` or `[default]`, dependencies, and
  concrete verify commands with expected results. matt-auto builds the steps in
  this order and runs each step's commands; a `[deep]` step raises the review tier. State manual checks honestly
  where no command can decide the result. Deep covers invariants, concurrency,
  core interfaces and logic; default covers bounded implementation and mechanical work.
- `## 완료 조건`: the gates that end the implementation, confirmed with the rest;
  matt-auto runs exactly these and nothing more.
  - `검증`: always — every verify command passes on the final commit.
  - `리뷰`: `review-gate` and its cycle count (1 unless the risk earns 2), or `없음`
    for a change with no logic (docs, config).
  - `QA`: `qa-gate` when an acceptance item is behaviour on a runnable surface;
    otherwise `N/A` and why.
- `## 확인`: the user's confirmation and which revision/content it covers.

matt-auto may append `## 구현 메모` to a confirmed spec: one line per place the
build left the written plan (what changed, why, the D-id it replaces). Design never
adds to it; a new revision folds the lines into the decisions and drops the section.

## Brief (`--brief`)

A brief is a confirmed spec for small work: one step in matt-auto. Same
frontmatter; matt-auto also runs a spec with no `## 결정` as a brief. The body has only these sections:

- `## 목표`: what and why, three to five sentences.
- `## 수용 기준`: numbered; each item names its verify command and expected result.
- `## 비목표`: what stays untouched.
- `## 확인`: the user's confirmation of this revision.

`## 완료 조건` is optional in a brief; without it matt-auto runs verification and
one review cycle. A brief has no `## 결정`. When a choice needs the user (two or more real options),
it is no longer a brief: continue with the full workflow and the sections above.

Do not copy transient execution routes or terminal handles into the contract.
Existing `design-map: 1` specs remain valid legacy inputs: keep their decisions,
`status`, and `metric`.
Do not rewrite an old spec merely to rename its authoring skill.
