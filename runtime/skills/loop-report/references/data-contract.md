# Common data contract

Every loop's `<slug>.data.json` carries these keys; `render.py` refuses data that breaks them.

```json
{
  "title": "실행 제목, in Korean",
  "slug": "run-slug",
  "generated": "2026-09-04",
  "summary": "2-4 plain-language sentences for someone with zero context, in Korean.",
  "progress": {
    "state": "running",
    "updated": "2026-09-04T10:12:00+09:00",
    "startedAt": "2026-09-04T09:30:00+09:00",
    "current": "지금 무엇을 하고 있는지 한 줄",
    "note": "선택 — 읽는 사람이 알아야 할 한 줄",
    "blockers": [ { "title": "H004", "reason": "측정 실패", "detail": "bench.py exit 2 — 머지 후 metric이 실행되지 않음" } ]
  },
  "outcome": {
    "baseRef": "2dacebe", "headRef": "3b0523e", "branch": "feature/x",
    "note": "이 diff가 무엇인지 한 줄 — 생략 가능",
    "files": [ { "path": "src/foo.ts", "status": "added", "kind": "code", "added": 120, "removed": 0, "note": "이 파일이 하는 일, 한 줄" } ]
  }
}
```

- Everything else in the file belongs to the view (see the loop's own skill for its keys).
- `progress` is present from the moment the loop is under way until it ends. `state` is `running` / `blocked` / `done`; `updated` is read from the clock (`date -Iseconds`) when you write the file — a stamp typed from memory makes the page's "N분 전 갱신" lie. `startedAt` drives 경과; percent and ETA come from the view.
- `progress.blockers` is for anything that stops the run and has no node in the view: `title`, a short `reason`, and a `detail` with the specific, checkable fact. "막혔습니다" with no detail is the failure the box exists to prevent.
- The page polls while `state` is not `done` (and on a gate page with no `progress` yet), skipping the reload while the reader has unsaved edits. `state: "done"` on the final regeneration is what stops it.
- `outcome` is the final regeneration only, together with `progress.state: "done"` (`render.py` refuses it otherwise). `status` ∈ added / modified / deleted / renamed; `kind` ∈ code / docs (`.md`/`.mdx`/`.txt`/`.rst` and docs directories) / other (lockfiles, generated output, binaries). `added` / `removed` come from `git diff --numstat <baseRef>..<headRef>` — never estimated; a binary gets `0`/`0` and a note. Leave the loop's own bookkeeping (its log folder, `.unlazy/**`, `.auto-loop/**`) out. `note` is one Korean line per file. Totals are computed in the page.
- Every human-facing string is Korean; ids and JSON structure stay English.
