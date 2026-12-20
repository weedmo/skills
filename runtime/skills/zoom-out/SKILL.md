---
name: zoom-out
description: Step back from a whole project (code, docs, Notion, research, a deck), find what the user actually wants, question the big decisions, and propose a much simpler version with proof. Use only when the user calls /zoom-out or asks to "zoom out", "step back", "전체를 다시 봐", "다 걷어내고 단순하게".
disable-model-invocation: true
background: false
---

# Zoom out

Projects built with AI grow by adding: ask, add, break, patch, repeat. Nobody steps back,
so the core objects and steps end up too complex and no longer fit the goal.
This skill is that step back. The user should look at the result and think
"this is so much simpler and closer to what I wanted", and once, "I didn't think of that".

This is a stance, not a checklist. Use judgment over any line below.

## The stance

- **Intent over instructions.** What the user typed is a pointer. Find the real goal,
  the 10% that matters, and say it in their words. Newer prompts outrank older ones.
  If their request works against their own intent, say so and follow the intent.
  If the goal itself looks wrong, say that too.
- **Remove before you edit, edit before you add.** Assume layers of patches nobody
  questioned. The burden of proof is on keeping a thing. Simpler means easier to
  understand, not shorter.
- **The cheap design first.** Look for the version that makes most of the work disappear:
  reuse what exists, one call instead of a system, one slice done end to end before scaling.
- **Proven or guessed.** Every claim says which, with confidence. Counts and dates,
  not "always". "No data" beats a guess.
- **Ask once, then keep going.** Batch the real forks. Anything destructive or outward-facing
  (deleting, restructuring, sending) waits for a yes.

## Pieces that already exist (use, don't redo)

- Recover past prompts and context: pstack `recall`
- Restate intent: pstack `in-your-own-words`
- Widen options: pstack `principle-exhaust-the-design-space`
- Cut: pstack `principle-subtract-before-you-add`
- Prove: pstack `principle-prove-it-works`, pstack `principle-explain-the-number`
- Clean prose: pstack `unslop`

## Budget

Read the user's prompts, memory, and project files that this session can reach;
say which sources you could not see. Research online only where it changes a decision.
Stop at the first report below and wait, unless the user said "just go".

## First report (in the user's language, plain words, numbered items)

1. **Real intent**: a few sentences in the user's wording.
2. **Top 5 decisions to question**, ranked, each with why.
3. **Gaps**: missing / think we have but don't / should be good but is bad / blind spots.
4. **5 directions**, safe to radical (think of more, show 5), with the pick and why.
5. **Simplification plan** with real before/after numbers (files, lines, pages, DBs, rules, steps).
6. **Checks run**: what was checked, what it showed, proven vs guessed, what was not checked.
7. **Questions**: one batch, numbered.

End with one line: "Or should I just go ahead and fix everything?"
If yes: decide every question with best judgment, perfect one small slice end to end,
then scale, and report before/after with proof.
