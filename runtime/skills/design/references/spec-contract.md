# Spec contract

The spec must stand alone in another session. Prose is Korean; code identifiers and
commands keep their spelling.

```yaml
---
slug: feature-name
revision: 1
kind: build
status: draft
artifact: none
---
```

- `status`: `draft` until the user confirms this revision, then `confirmed`.
- `kind`: `build` (made by `pair-loop`) or `experiment` (a measured number made better
  by `auto-loop`: speed, an eval score, a training metric, a research question with a
  fixed evaluation).
- `experiment` specs add `metric`: `name`, `command` (last line one number),
  `direction` (`lower` / `higher`), `target`, `target_files`, `guard`, `forbidden`.
  For research, `forbidden` lists the evaluation and its data, and `command` runs one
  experiment within a fixed budget so results compare. A Rust port fills these from
  `$rust-rewrite` steps 1–3.
- `artifact`: the teach-me page, or `none`.

Sections:

- `## 큰 틀`: the problem, the solution, constraints, enough context for a fresh agent.
- `## 목표` / `## 비목표`.
- `## 구조`: the proposed structure (final once confirmed): interfaces and data ownership.
- `## 결정`: D-id · question · choice · rationale · status (`확정` / `가정` / `열림`). A
  confirmed spec has only `확정` rows.
- `## 수용 기준`: numbered, externally observable, each with the command or check that
  decides it. pair-loop turns these into its goal.
- `## 구현 순서`: ordered steps with their verify commands.
- `## 확인`: the user's confirmation and the revision it covers.

Small work may skip `## 구조`, `## 결정` and `## 구현 순서`. Older specs (`design-map: 1`,
`matt-design: 1`, `kind: feature` / `optimize` / `research`) stay valid inputs.
