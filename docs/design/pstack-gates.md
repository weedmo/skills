---
slug: pstack-gates
revision: 1
kind: feature
status: confirmed
branch: feat/pstack-autoplan
---
# pstack을 fix·리뷰·시각 보고에 붙이기

- 날짜: 2026-12-03
- 근거: 사용자 요청 (2026-12-02), pstack 원본 [`michael-denyer/pstack-claude`](https://github.com/michael-denyer/pstack-claude)의 `statechart`, `correct`, `no-comments`

## 큰 틀

pstack의 세 스킬을 loop의 정해진 자리에 끼운다. vendored Matt 스킬(`diagnosing-bugs`,
`improve-codebase-architecture`)은 매일 upstream에서 덮어써지므로 고치지 않고, 그 둘을
부르는 자체 스킬 `matt-fix`가 순서를 가진다.

| pstack 스킬 | 자리 |
|---|---|
| `statechart` | `pr-visual`의 State 파트: 흐름도·영상으로 못 보여주는 상태 변화를 As-Is / To-Be statechart로. `matt-fix` 1단계에서 상태 버그의 재현 경로 |
| `correct` | `matt-fix` 5단계: 고친 실수의 class를 아키텍처 → 타입 → lint → 테스트 → 문서 순으로 막고, 새 검사가 수정 전 코드에서 실패함을 보인다 |
| `no-comments` | loop가 만든 diff마다 리뷰 전에: matt-auto(QA·리뷰 각 사이클 전), autocode PR 직전, `matt-fix` 6단계 |

## 결정

| ID | 질문 | 선택 | 근거 |
|---|---|---|---|
| D1 | 여러 안 중 누가 고르나 | 에이전트가 추천, 대화형에서는 사용자가 확정. 자율 loop 안(`--auto`)에서는 추천안 자동 채택 후 근거 기록 | 사용자 확정 |
| D2 | `no-comments` 범위 | loop가 만든 diff마다 | 사용자 확정 |
| D3 | pstack 배포판 | `michael-denyer/pstack-claude` (Claude Code·Codex 네이티브 플러그인, 그 밖은 `npx open-pstack`) | 사용자 확정 |
| D4 | 작업 브랜치 | `feat/purpose-loops` 계속 | 사용자 확정 |
| D5 | pstack의 `poteto-mode` 라우팅 hook | 설치기가 `session hook: off`를 기록 (사용자 sheet에 값이 있으면 그대로) | 제안: 라우터가 둘이면 loop와 충돌 |
| D6 | vendored 스킬 수정 | 하지 않음. `matt-fix`가 감싸고, `CLAUDE.md`가 버그·개선 작업을 `matt-fix`로 보낸다 | upstream sync가 덮어씀 |

## 비목표

- `pr-babysit`의 CI 수정 diff에는 `no-comments`를 넣지 않는다 (단어 예산 1,100 중 2 남음).
- pstack이 없을 때 대체 구현을 만들지 않는다. `no-comments`와 `statechart` 자리는 `skipped — pstack missing`을 한 번 말하고 진행한다. `matt-fix`의 `correct` 단계만 같은 규칙(단계 순서, 수정 전 코드에서 실패 증명)을 손으로 따른다: 재발 방지는 pstack 설치 여부와 무관한 목표다.

## 수용 기준

1. `npm test` 통과. `matt-fix/SKILL.md`가 두 에디션에서 같지 않으면 `check-words`가 실패한다.
2. `changes.json`의 `states`(As-Is / To-Be `stateDiagram`, 규칙 표)가 페이지의 "상태 전이" 절로 그려지고, 한쪽이 빠지거나 `stateDiagram`이 아니면 검증 오류다.
3. `install.mjs --dry-run`이 Claude Code·Codex에 pstack 설치 명령과 `session hook: off` 기록을 보여 주고, 이미 `session hook:` 줄이 있는 sheet는 건드리지 않는다.
