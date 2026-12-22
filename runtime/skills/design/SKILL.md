---
name: design
description: "Plan before building: grill the design on your own (facts looked up, each open choice taken at its recommended answer and marked as an assumption), write a spec, and hand the user one plan to confirm or correct. The plan is text in chat by default; --html renders it as a teach-me page with structure diagrams. Hands off to pair-loop (build) or rsi-loop (measured experiments). A bug goes to fix-anything."
background: false
---

# Design

Plan without making the user answer questions one by one. You grill the design
yourself, write the spec, and show the plan once. The user's only job is to confirm
it or correct it.

## Workflow

1. **Read.** The request, the relevant code, `GLOSSARY.md` / ADRs, and any supplied
   spec (keep its slug and D-ids).
2. **Grill yourself.** Treat the design as a tree of decisions: settle the ones nothing
   else depends on being open, then the ones they unblock, and answer each yourself:
   - A fact (what the code does, what a library supports, a current number) → look it
     up. Never guess a fact.
   - A choice → compare the options with evidence and take your recommendation. Record
     it as `가정` with the rejected options and why. A choice the user already stated is `확정`.
   - Use the project's own terms. A new or fuzzy term gets one precise name in
     `GLOSSARY.md` (definitions only). Offer an ADR only for a choice that is hard to
     reverse, surprising later, and a real trade-off.
   - Prefer modules that hide much behind a small interface, tested through it.

   Stop when no decision is left. A branch that reopens twice stays `열림` with both
   options. Do not stop to ask during the loop.
3. **Write the spec.** `docs/design/<slug>.md` per
   [references/spec-contract.md](references/spec-contract.md), `status: draft`.
4. **Show the plan.**
   - Default: in chat. First the assumptions and open decisions that matter most,
     riskiest first, each with its recommendation and alternatives. Then the change in
     a few lines (a plain-text arrow sketch when structure matters), the acceptance
     checks, and the spec path.
   - `--html`: run `$teach-me` on the spec (a design page: current and proposed
     structure, open decisions first). Set the spec's `artifact:` to the page.
5. **Confirm once.** Ask the user to confirm or correct.
   - A correction makes that decision `확정`, reopens only the decisions that depend
     on it, and re-runs steps 2–4.
   - Each `열림` row needs the user's own choice; a general "좋아요" does not pick one.
   - Confirmation with nothing `열림` → every `가정` becomes `확정`, `status: confirmed`,
     recorded in `## 확인`.

   End with the spec path and the next command: `$pair-loop --spec <path> --impl <cli>:<model>`
   for a build, or `$rsi-loop init --spec <path>` for measured experiments. Confirmation
   never starts execution; a separate request does.

## Revising a confirmed design

Increment `revision`, keep the D-ids, record what changed and why, and keep the old
revision in git. A running build keeps its revision until the user confirms the new one.
