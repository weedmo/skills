---
matt-design: 1
slug: matt-auto-direct
revision: 1
kind: feature
loop: matt-auto
status: confirmed
artifact: none
---

# matt-auto direct — spec을 읽고 바로 구현

## 큰 틀

matt-auto는 구현 전에 준비하는 일이 많았다: spec 해시 고정, 로그 파일, probe,
로그에 쓰는 티켓, 단계가 바뀔 때마다 다시 찍는 진행 보드, 항상 도는 QA와 리뷰
2사이클, 설계와 조금만 달라져도 멈추는 변경 통제. 같은 일을 프롬프트로 시키면
더 잘 된다는 것이 사용자의 관찰이다. matt-design이 이미 grilling으로 확정
spec을 만들므로, 그 문서를 그대로 구현 지시로 쓰고 끝내는 조건도 문서에 둔다.

## 목표

- matt-auto는 확정 spec을 읽고 이 세션에서 바로 구현한다. 준비 단계가 없다.
- 끝내는 조건은 스킬이 아니라 spec의 `## 완료 조건`이 정한다.
- 만드는 방법이 달라지는 발견은 멈추지 않고 반영한다.

## 비목표

- matt-design의 self-grill, html-plan, 확정 절차는 그대로다.
- ship 모드의 PR 조건, ship ledger, watch / babysit은 내용이 그대로다.
- weed-harness 스킬(`review-gate`, `qa-gate`, `pr-visual`)은 건드리지 않는다.

## 결정

| ID | 질문 | 선택 | 근거 | 상태 |
|---|---|---|---|---|
| D1 | 품질 게이트를 어디에 두나 | spec의 `## 완료 조건` (검증 항상, 리뷰·QA는 적힌 것만) | 작업마다 필요한 게이트가 다르고, 사용자가 계획서에서 함께 확인한다 | 확정 |
| D2 | `## 완료 조건`이 없는 spec | 검증 + 리뷰 1사이클 | 기존 spec과 brief가 리뷰 없이 끝나지 않게 한다 | 확정 |
| D3 | 로그 파일·해시 고정·티켓·probe·진행 보드·`--confirm` | 모두 제거 | 구현 결과에 기여하지 않고 주의만 쓴다. 단계는 spec의 `## 구현 순서`가 이미 가진다 | 확정 |
| D4 | 구현 중 설계와 달라질 때 | 만드는 방법은 반영하고 spec `## 구현 메모`에 한 줄, 무엇을 만드는지(수용 기준·범위·외부 인터페이스·데이터 의미)는 멈추고 matt-design으로 | 프롬프트 방식의 장점인 즉시 조정을 살리고, 사용자가 확정한 결과는 지킨다 | 확정 |
| D5 | `execution-core.md` | 삭제, 절차는 SKILL.md 하나에 | 한 번 실행에 읽는 파일을 하나로 줄인다 | 확정 |
| D6 | ship 모드 | `references/ship.md`로 이동, ship 플래그일 때만 읽음 | 플래그 없는 실행이 읽을 필요가 없다 | 확정 |
| D7 | PRD와 spec을 따로 두나 | 하나의 spec (큰 틀·목표·비목표가 PRD 부분) | 같은 결정이 두 문서에 적히면 어긋난다 | 확정 |
| D8 | 이름만 불리는 vendored 스킬 (`to-spec`, `prototype`, `retro`, `code-review`, `setup-matt-pocock-skills`) | 삭제하고 동기화 목록에서 뺀다 | 감사 결과 빼도 루프 동작이 같다. `matt-design`은 spec contract만으로 spec을 쓴다 | 확정 |

## 수용 기준

1. `npm test`가 통과한다.
2. 두 에디션의 matt-auto `SKILL.md`가 각각 700단어 이하이고 티켓, 로그 파일, 진행 보드를 지시하지 않는다.
3. spec contract가 `## 완료 조건`과 `## 구현 메모`를 정의하고 두 에디션에서 같다.

## 완료 조건

- 검증: `npm test`
- 리뷰: 독립 리뷰 1사이클
- QA: N/A (실행할 앱이 없는 문서 변경)

## 확인

2026-12-08 사용자가 대화에서 방향을 확정했다: grilling으로 만든 문서로 바로 구현, 구현 쪽 준비 작업 축소.
