---
name: teach-me
description: "Explain something as one HTML page that teaches it: a plain definition first, then diagrams that build the picture up one part at a time, drawn to fixed drawing rules and checked in a real browser before handoff. Use for /teach-me <topic>, 'artifact로 만들어줘', '그림으로 보여줘', '구조도 그려줘', a PR's As-Is / To-Be, or when design runs with --html. Always produces the page, never a text-only answer."
background: false
---

# Teach me

The user asked for a page, so the answer is a page. A chat reply that only describes
the page, or prose in place of the diagrams, is a failed run.

## 1. Decide what to teach

- The subject: the topic, a change (`<base>..HEAD`), a spec, a design this session
  holds, or a codebase area.
- The reader and why they ask (about to change it, reviewing it, new to it), read
  from the conversation, not asked.
- The two or three things they should walk away understanding. Put the depth there.

Collect the facts first: read the code, the diff or the spec. Never draw a box you
have not seen in the source. Mark anything you could not confirm as `확인 안 됨`.

## 2. Write the page

Korean prose and labels; real code identifiers keep their spelling. Order:

1. **What it is**: one or two plain sentences, the way a senior engineer says it out loud.
2. **Build-up diagrams**: for three or more moving parts, a short series where each
   diagram redraws the last and adds one part (A→B, then +C, then the return path).
   One all-at-once diagram is a reference, not teaching.
3. **How it works**: per part, the problem it solves and the mechanism, beside its diagram.
4. **Why it is this way**: the trade-off or the decision behind it, when known.
5. **Change pages** (a PR, a design): As-Is and To-Be side by side, the changed parts
   labeled, then a short table of what changed and why. A state change a picture
   cannot show gets a statechart from pstack `statechart`.
6. **Decisions** (design pages only): open and assumed decisions first, each with its
   recommendation and alternatives.

Detail goes in `<details>`, not on the main view. No framing labels ("핵심은",
"TL;DR"), no filler sentences.

## 3. Draw and verify

Follow [references/drawing.md](references/drawing.md) for every diagram, the theme,
and the render check. On Codex also follow [references/codex.md](references/codex.md)
for delivery. On Claude Code publish with the Artifact tool, one route for the whole
session; a Claude session without the Artifact tool delivers the Codex way.

Hand over only after the render check passes on the live page, in both themes. Reply
with the link, the two or three things the page teaches, and one line on what the
check covered.
