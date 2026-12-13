---
name: matt-design
description: "Plan session for every loop: grill the design on its own — facts looked up, each open choice taken at its recommended answer and marked as an assumption — until the design tree is settled, then write the spec and hand the user one HTML plan ($html-plan) to confirm or correct. Covers a feature, a performance change or Rust port, or an autoresearch-style experiment. --brief writes a short spec for small work. A bug or a picked improvement candidate goes to $matt-fix."
background: false
---

# Matt Design

Plan without making the user answer questions one by one. You grill the design
yourself, write the spec, and hand the user one HTML plan. The user's only job is
to confirm the plan or correct it. `$matt-auto` / `$autocode` own implementation.
A bug, a regression, or a picked `$improve-codebase-architecture` candidate goes
to `$matt-fix`; it comes here only when its chosen option needs a design.

## Workflow

1. **Recover context.** Read the request, the relevant code, `GLOSSARY.md` / ADRs,
   and any supplied spec (keep its slug and D-ids). Do not set up a tracker.
2. **Self-grill loop.** Follow `$grilling`'s method — a design tree, rounds over
   the frontier of decisions whose prerequisites are settled — but answer every
   round yourself:
   - A fact (what the code does, what a library supports, current numbers) → look
     it up: read the code, or take the lookup route (`gate-route.mjs --role lookup
     --host <claude|codex>`) for searches whose path you do not need. Never guess a fact.
   - A choice → compare the options with evidence and take your recommended answer.
     Record it in the decision table as `가정` (assumption) with the rejected
     options and why. A choice the user already stated is `확정`.
   - Use `$domain-modeling` for terms and `$codebase-design` for modules, seams
     and interfaces. Run a throwaway experiment only when it answers a concrete
     question (disposable evidence, not implementation).

   Recompute the frontier after each round and stop when it is empty. A branch
   that reopens twice stays `열림` (open) with both options and goes to the user.
   Do not stop to ask the user during the loop.
3. **Write the spec.** Write `docs/design/<slug>.md` per
   [references/spec-contract.md](references/spec-contract.md), `status: draft`,
   from what the loop settled; record the testing seams as `가정`. Every `가정` and `열림` row stays visible in
   `## 결정`. Give every step its verify commands and choose `## 완료 조건` per
   the contract.
4. **Render the plan.** Follow `$html-plan` with the spec as the source; write
   `reports/<slug>-plan.html` and set `artifact:` to it. Put a `확인할 가정` section
   first: each `가정` and `열림` decision with its recommendation, alternatives and
   impact, the riskiest first, in a compact decision table. Explain the change
   with a diagram built from the spec. Use a component map for boundaries, a
   flow for interactions, or a before/after sketch for a redesign. Label the
   affected parts and their relationships. Show implementation order on the
   diagram or in a short adjacent sequence. Keep acceptance criteria as terse
   checks beside the completion gates, and reserve prose for trade-offs the picture cannot convey. Deliver it (Claude Code: the Artifact tool; Codex:
   `python3 <loop-report>/assets/deliver.py publish --page <file>`).
5. **Hand off once.** Give the plan link and a short list of the assumptions that
   matter most. Ask the user to confirm the plan or correct any decision.
   - A correction makes that decision `확정`, reopens only the decisions that
     depend on it, runs step 2 for them, then steps 3–4: the spec is rewritten
     before the plan is re-rendered.
   - Each `열림` row needs the user's own choice; a general "좋아요" does not pick
     one. While any remains, ask only about those.
   - Confirmation of this revision with no `열림` left → every `가정` becomes
     `확정`, `status: confirmed`, recorded in `## 확인`. Silence or a reviewer is
     not confirmation.

   End with the spec path and the command its `loop` selects —
   `$matt-auto --spec <path>` or `$autocode init --spec <path>` — run in a new
   session that receives only the path (Claude Code: `/model opus`). Confirmation
   never starts execution; a separate explicit request does.

## Brief mode (`--brief`)

For small work (one step in matt-auto). Skip the self-grill loop: read the
request and code, write a brief per the spec contract (목표 · 수용 기준 · 비목표 ·
확인), show the change as a one-line sketch in chat, and ask for one confirmation; no HTML plan. When a
choice has two or more real options, it is no longer a brief: run the workflow.

## Revising an established design

Draft a new revision before changing a confirmed spec: increment `revision`, keep
D-ids, record what changed and why, and keep the old revision in version control
or, when it is uncommitted, as a sibling snapshot `<slug>.r<N>.md`.
A running implementation keeps building its revision until the user confirms the
new one. When matt-auto raises a design question, run step 2 on the affected
D-ids and steps 3–5 for the new revision; fold its `## 구현 메모` lines into the
decisions and delete that section.

When the user asks for an architecture picture, follow
[references/visualize.md](references/visualize.md); the decisions and the spec stay here.

## Availability

Read the named skills from this package and weed-harness. A missing Matt skill or
`$html-plan` → report which one; without `$html-plan`, set `artifact: none` and
give the diagram inline (plain-text arrows work), the spec path and the assumption list in chat.
