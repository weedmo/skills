# --improve: finding a candidate

Read this for `--improve` only. The aim is modules that hide a lot of behaviour behind
a small interface, so a change or a bug stays in one place and tests can go through the
interface.

1. **Where to look.** The area the user named; otherwise the files that keep coming up
   in `git log`. A refactor pays off where the code still changes. Read `GLOSSARY.md`
   and the ADRs for that area, and use their names.
2. **What counts as friction.** One concept spread over many small modules; an interface
   nearly as complex as what it hides; callers that must know a module's internals or
   its call order; a rule kept in two places; code that can only be tested by mocking
   its own collaborators. Test a suspect by imagining it deleted: if the complexity
   vanishes, it was a pass-through; if it reappears in every caller, it earns its place.
   An abstraction with one implementation is not yet justified.
3. **Show the candidates** in chat, strongest first: files, the friction with file:line
   evidence, what would change, what gets easier to change or test, and the strength
   (strong / worth exploring / speculative). A candidate that contradicts an ADR says so
   and why it is worth reopening. Say which one you would take first.
4. **The user picks.** Settle the constraints and the new interface with them before
   step 1 of the procedure. Under `--auto`, take your first recommendation and log it.
   When the user rejects a candidate for a lasting reason, offer to record it as an ADR.

## In the procedure

- Step 1: the red command is a test or check that shows the friction (the test that
  needs three mocks, the rule found in two files). When none can exist, say so and use
  the candidate's evidence.
- Step 4: with evidence only, first pin the current behaviour with a test that passes
  before and after the change.
- Step 5: the mistake class is the friction, and the check keeps the old shape from
  coming back (an import-boundary lint, a type the old call no longer compiles against).
