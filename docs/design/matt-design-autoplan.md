---
slug: matt-design-autoplan
revision: 1
kind: feature
status: confirmed
branch: feat/pstack-autoplan
---
# matt-design: 스스로 grilling하고 HTML 계획서 하나로 넘기기

- 날짜: 2026-12-03
- 근거: 사용자 요청 — "grilling이 알아서 loop가 돌고 html plan까지 돌아서 기획을 해서 나한테 줬으면 좋겠어. skill도 가볍게"

## 큰 틀

matt-design은 사용자와 결정을 하나씩 주고받던 인터뷰에서, 에이전트가 `$grilling`의 설계 트리와
frontier 방식으로 스스로 묻고 답하는 loop로 바뀐다. 사실은 조회하고, 선택은 추천안을 `가정`으로
기록한다. 끝에 spec(`docs/design/<slug>.md`)과 `$html-plan` 계획서(`reports/<slug>-plan.html`)를
한 번에 넘기고, 사용자는 확인하거나 결정을 고친다.

## 결정

| ID | 질문 | 선택 | 근거 |
|---|---|---|---|
| D1 | 선호에 달린 결정 | 추천안으로 진행해 `가정`으로 표시, 끝에 한 번 확인. 같은 가지가 두 번 다시 열리면 `열림`으로 사용자에게 | 사용자 확정 |
| D2 | 무엇을 덜어내나 | Jev 확률 결정 리포트(`design-report.mjs` 경로)를 matt-design에서 제거. `--brief`, 요청 시 아키텍처 페이지(`references/visualize.md`)는 유지 | 사용자 확정 |
| D3 | html-plan 출처 | `plannotator/effective-html@5ce160a`의 `skills/html-plan`을 weed-harness에 그대로 vendoring (MIT, `UPSTREAM.md`) | 사용자 확정 |
| D4 | vendored `grilling` 수정 | 하지 않음. matt-design이 "방법은 따르되 답은 스스로"로 감싼다 | upstream sync가 덮어씀 |
| D5 | 결정 상태 | spec `## 결정`에 `확정` / `가정` / `열림`. 확정된 spec은 `확정`만 | 확인 범위를 계획서에서 바로 보이게 |
| D6 | Jev 도구 | `model-routing`의 `decision.mjs`, `design-report.mjs`, `references/jev-decision.md`, 테스트, 예제, npm 스크립트 삭제 | 사용자 확정 (2026-12-03): 사용처 없음 |

## 비목표

- spec 계약의 다른 필드와 matt-auto / autocode 인계는 바꾸지 않는다.

## 수용 기준

1. `npm test` 통과. matt-design `SKILL.md`가 두 에디션에서 다르면 `check-words`가 실패한다.
2. matt-design `SKILL.md`가 이전(1,078단어)보다 짧다.
3. 설치기가 `html-plan`을 모든 플랫폼의 weed-harness 스킬과 함께 복사한다.
