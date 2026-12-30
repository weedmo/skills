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

## 버전 고정 (2026-12-06, weed-harness 9.4.0)

pstack은 hook까지 배포하는 서드파티 플러그인이라, 매일 upstream main을 따라가던 자동 업데이트를
없애고 검토한 커밋 하나에 고정한다.

| ID | 질문 | 선택 | 근거 |
|---|---|---|---|
| D7 | 고정 위치 | 저장소 루트 `pstack.lock.json` (`repo`, 40자 `commit`, `version`) | 설치기·hook·workflow가 같은 파일을 읽는다 |
| D8 | Claude Code 고정 | `claude plugin marketplace add michael-denyer/pstack-claude@<sha>` | [Marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md): `ref`에 전체 SHA를 두면 갱신·자동 업데이트가 그 커밋을 벗어나지 않는다(v2.1.324+). 2.1.337에서 확인 |
| D9 | Codex 고정 | `codex plugin marketplace add michael-denyer/pstack-claude --ref <sha>` | 공식 문서에는 없고, codex-rs 소스(`marketplace_upgrade/git.rs`: 전체 SHA ref는 원격 조회 없이 그대로 사용)와 Codex 0.174.0 실행으로 확인 |
| D10 | 이미 설치된 pstack | 설치기와 SessionStart hook이 설치된 ref가 lock과 다르면 marketplace를 지우고 고정 SHA로 다시 추가·설치 | 같은 이름으로 다른 source를 추가하면 Claude Code가 거절한다. 중간에 실패하면 `~/.agents/.pstack-*-repin` 표시로 다음 세션에 재시도 |
| D11 | 업데이트 경로 | 주 1회 `sync-pstack.yml`이 upstream main으로 lock을 올리는 PR(`chore/pstack-lock`)을 연다. 본문에 compare 링크, hook·agent 변경 파일, 안전 스캔 결과 | 사람이 읽고 머지해야 설치본이 움직인다. `GITHUB_TOKEN` PR이라 Test workflow는 돌지 않고, job 안에서 `npm test`를 돌린다 |

수용 기준:

4. `install.mjs --dry-run`이 고정 SHA를 포함한 설치 명령을 보이고, 고정되지 않은 기존 설치에는 remove → add@sha → install을 보인다.
5. hook을 두 번 돌려도 두 번째는 아무것도 하지 않는다(설치 ref가 이미 lock과 같음).

## 필요한 skill만 배포 (2026-12-30)

pstack 68개 중 weed-harness가 쓰는 것은 일부인데, 설명은 매 세션 전부 올라온다. Claude Code의
`skillOverrides`는 마켓플레이스 플러그인의 skill에 적용되지 않으므로 골라 끌 수 없다. 그래서
고정 커밋에서 필요한 19개만 뽑아 `pstack@weed-plugins`로 배포한다. D8–D10을 대체한다.

| ID | 질문 | 선택 | 근거 |
|---|---|---|---|
| D12 | 남기는 기준 | weed-harness가 이름으로 부르는 skill 11개와, 그 skill이 부르는 8개 (`scripts/pstack.mjs`의 `USED`, `CALLED`) | 사용자 확정 |
| D13 | 플러그인 이름 | `pstack` 유지 | `/pstack:correct` 같은 기존 호출이 그대로 동작 |
| D14 | 업스트림 수정 | 원문 복사가 기본. 빠진 skill을 가리키는 문장만 `EDITS`로 고치고, 정확히 한 번 일치하지 않으면 빌드 실패. Codex 매핑만 직접 쓴 짧은 문서로 교체 | 업스트림이 바뀌면 조용히 깨지지 않고 주간 PR 작업에서 드러난다 |
| D15 | 버전 | weed-harness와 같은 버전 | 추출 목록만 바뀌어도 설치본이 갱신된다 |
| D16 | 기존 설치 교체 | SessionStart hook이 새 pstack을 먼저 설치하고, 성공한 뒤에만 `pstack-claude`를 지운다 | 중간에 실패해도 pstack이 남는다 |
| D17 | 사용자가 끈 pstack | hook이 설치·갱신·제거를 하지 않는다 | Codex의 `plugin add`는 꺼 둔 플러그인을 다시 켠다. 안 쓰려면 삭제 대신 비활성화한다 |

수용 기준:

6. `node scripts/pstack.mjs build <고정 커밋 checkout>` 결과가 커밋된 `plugins/pstack`과 같다 (Test workflow).
7. weed-harness 문서가 남기지 않은 pstack skill을 부르면 `npm test`가 실패한다.
8. hook은 `pstack-claude`를 한 번만 교체하고, 두 번째 실행에서는 아무것도 하지 않는다.
