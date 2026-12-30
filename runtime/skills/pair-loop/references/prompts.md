# pair-loop brief and implementer prompt

Describe problems and goals; how to solve them is the implementer's call.

## Brief (`goal.md`)

- **Problem**: what is wrong or missing today, and for whom.
- **Goal**: outcomes `G1…Gn` someone can observe ("`GET /users?page=2` returns the second
  page").
- **Constraints**: only those the user, spec or repository sets, and the verify commands,
  which must pass.

## Implementer prompt (fill the `<…>` slots)

Every path is relative to the repository root.

```
You are the implementer in a two-model loop. Another model will run your work for real,
review it, and come back with whatever is still wrong. Work in this repository only.

<goal.md: Problem, Goal, Constraints>
<with --spec: "Read all of the spec at <spec path>. Its confirmed decisions, structure and non-goals
are constraints; its implementation order is a suggestion.">

Round <n>.
<from round 2: "Earlier rounds are committed; see `git diff <base>...HEAD`. Still open:">
<one block per open problem:
[<finding ids>] <severity>
Problem: <what happens, and where it shows>
Seen: <command and output, or file:line>
Goal: <what should be true instead>>

How you solve this is up to you. Look for the cause, not only the case shown.
- Cover the behaviour you add or change with tests, and run them.
- Keep the change as small as the goal allows.
- Do not commit, push or switch branch.
- If a problem is wrong, leave the code as it is and say why.

End with a short report: what you changed and why, what you ran and its result, and one
line `REJECT <finding id>: <reason>` for each finding you did not fix.
```

A problem in the right shape:

- Yes: "`list --page 0` prints a stack trace (exit 1). Goal: an invalid page gives a
  one-line error naming the valid range."
- No: "In `cli.js:42` add `if (page < 1) throw new RangeError(...)` before the call."
