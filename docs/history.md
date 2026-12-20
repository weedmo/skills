# Version history

On 2026-12-20 every tag was renumbered with the release rules in the README: a major
only where the way the harness works changed, a minor where a skill appeared that the
previous release did not have, a patch for everything else. The old numbers (v0.0.0 …
v10.1.3) counted packaging changes as majors and were bumped by hand.

## Majors

| Version | Date | What changed | Old tag |
| --- | --- | --- | --- |
| 1.0.0 | 2026-03-09 | A Claude Code plugin bundling skills, hooks and other plugins | v0.0.0 |
| 2.0.0 | 2026-03-29 | Bundled plugins dropped; the harness is skills only | v2.0.0 |
| 3.0.0 | 2026-09-04 | Hypothesis-driven loops on one shared loop runtime | v3.0.0 |
| 4.0.0 | 2026-09-21 | Planning with the user split from autonomous execution | v6.0.0 |
| 5.0.0 | 2026-11-26 | One main session writes; subagents only look things up or review | v7.4.0 |
| 6.0.0 | 2026-12-20 | Five skills: design hands a spec to pair-loop or auto-loop with any model; every merge releases | — |

Old v5 (Claude/Codex split), v7 (worker host change) and v10 (one plugin for both
hosts) changed packaging only, so they are patches here.

## Every tag

The minor rule is mechanical: it compares skill directory names, so a rename counts
as a new skill.

| New | Old | Date | Commit | Why |
| --- | --- | --- | --- | --- |
| 1.0.0 | v0.0.0 | 2026-03-09 | 22f509b | major |
| 1.1.0 | v0.0.1 | 2026-03-12 | 1bc4371 | new: commit, issue-report, karpathy-guidelines, pr-ready, release, tsg |
| 1.1.1 | v0.0.2 | 2026-03-16 | d60776e | patch |
| 1.2.0 | v0.0.3 | 2026-03-17 | c5bca92 | new: autocode, devlog, paper-review, sync |
| 1.2.1 | v0.1.1 | 2026-03-17 | c935ea4 | patch |
| 1.3.0 | v0.1.2 | 2026-03-17 | 4721476 | new: auto_research |
| 1.3.1 | v0.1.3 | 2026-03-19 | 655bbf6 | patch |
| 1.4.0 | v0.1.4 | 2026-03-25 | 1d86eb8 | new: skill-recommend, test-validation |
| 1.4.1 | v0.1.5 | 2026-03-25 | ed0b9b7 | patch |
| 1.4.2 | v0.2.0 | 2026-03-28 | edb6754 | patch |
| 2.0.0 | v2.0.0 | 2026-03-29 | e1bb00a | major |
| 2.0.1 | v2.0.1 | 2026-03-29 | 3dd82e7 | patch |
| 2.0.2 | v2.0.2 | 2026-04-05 | 4e505c0 | patch |
| 2.0.3 | v2.0.3 | 2026-04-05 | 5b00df2 | patch |
| 2.0.4 | v2.0.4 | 2026-04-05 | dd3c580 | patch |
| 2.0.5 | v2.0.5 | 2026-04-05 | 72a3802 | patch |
| 2.0.6 | v2.0.6 | 2026-04-13 | f814e02 | patch |
| 2.1.0 | v2.0.7 | 2026-04-13 | 844d8a4 | new: context-budget |
| 2.1.1 | v2.0.8 | 2026-04-13 | ba6b45d | patch |
| 2.1.2 | v2.0.9 | 2026-04-13 | fe2625f | patch |
| 2.2.0 | v2.1.0 | 2026-04-15 | 7e7e756 | new: deploy-verify, qa-flow, visual-qa |
| 2.3.0 | v2.1.1 | 2026-04-15 | a93730c | new: merge-resolve |
| 2.3.1 | v2.1.2 | 2026-04-16 | b2c7d70 | patch |
| 2.3.2 | v2.1.3 | 2026-04-20 | 7005d71 | patch |
| 2.4.0 | v2.1.4 | 2026-04-26 | 9c0fb2f | new: verify-plan |
| 2.5.0 | v2.1.5 | 2026-04-26 | 24c7cdf | new: graphify, type-graph |
| 2.5.1 | v2.1.6 | 2026-04-26 | 566e828 | patch |
| 2.5.2 | v2.1.7 | 2026-04-26 | a5fc1cc | patch |
| 2.5.3 | v2.1.8 | 2026-04-26 | 988b13f | patch |
| 2.5.4 | v2.1.9 | 2026-04-26 | cb53472 | patch |
| 2.6.0 | v2.1.10 | 2026-04-26 | e1eef65 | new: setup |
| 2.6.1 | v2.2.0 | 2026-04-27 | 182f918 | patch |
| 2.7.0 | v2.2.1 | 2026-04-27 | 2b84c25 | new: qa-flow, scout, visual-qa |
| 2.7.1 | v2.2.2 | 2026-04-27 | 3611eb5 | patch |
| 2.8.0 | v2.2.3 | 2026-05-05 | 44d6b57 | new: diagnose, find-skills, grill-me, improve-codebase-architecture, tdd, to-prd |
| 2.9.0 | v2.3.0 | 2026-05-11 | 893094a | new: goal-set, refine-plan, team-dispatch, team-review, team-split |
| 2.9.1 | v2.3.1 | 2026-05-11 | 3c19743 | patch |
| 2.9.2 | v2.3.2 | 2026-05-13 | bda3454 | patch |
| 2.10.0 | v2.3.3 | 2026-05-13 | a85e34d | new: harness-sync |
| 2.10.1 | v2.3.4 | 2026-05-13 | b7b3d08 | patch |
| 2.10.2 | v2.3.5 | 2026-06-22 | f42a5df | patch |
| 2.11.0 | v2.3.6 | 2026-06-22 | 6c6a522 | new: brainstorming, executing-plans, finishing-a-development-branch, skill-subscribe, test-driven-development, using-git-worktrees, verification-before-completion, writing-plans |
| 2.11.1 | v2.3.7 | 2026-06-23 | 45d5b66 | patch |
| 2.11.2 | v2.3.8 | 2026-06-23 | 2579944 | patch |
| 2.12.0 | v2.3.9 | 2026-06-23 | 6c8cbbb | new: workflow-plan |
| 2.13.0 | v2.3.10 | 2026-06-23 | a6cbe8d | new: browse, diagram, qa, scrape |
| 2.14.0 | v2.4.1 | 2026-07-31 | c96915e | new: matt-interview, matt-orchestrator |
| 2.14.1 | v2.4.2 | 2026-07-31 | 6f09b21 | patch |
| 2.14.2 | v2.5.0 | 2026-07-31 | 7fbe98b | patch |
| 2.15.0 | v2.5.1 | 2026-07-31 | e758441 | new: super-loop |
| 2.15.1 | v2.5.2 | 2026-07-31 | a5d50b5 | patch |
| 2.15.2 | v2.5.3 | 2026-07-31 | 29fe410 | patch |
| 2.16.0 | v2.5.4 | 2026-08-03 | 4d1c581 | new: ask-matt, codebase-design, code-review, diagnosing-bugs, domain-modeling, grilling, grill-me, grill-with-docs, implement, prototype, qa, request-refactor-plan, resolving-merge-conflicts, setup-matt-pocock-skills, tdd, to-tickets |
| 2.17.0 | v2.5.5 | 2026-08-05 | 99204b5 | new: handoff, matt-auto, to-spec |
| 2.17.1 | v2.5.6 | 2026-08-06 | fa8125f | patch |
| 2.17.2 | v2.5.7 | 2026-08-11 | 62d1a81 | patch |
| 2.18.0 | v2.5.8 | 2026-08-11 | 11004b8 | new: merging-pr-queue |
| 2.19.0 | v2.5.9 | 2026-08-11 | 6a45657 | new: interview-report |
| 2.19.1 | v2.5.10 | 2026-08-21 | e2249d7 | patch |
| 2.20.0 | v2.5.11 | 2026-08-21 | 3a7e475 | new: pr-babysit |
| 2.20.1 | v2.6.0 | 2026-08-24 | 2be0af9 | patch |
| 2.21.0 | v2.7.0 | 2026-09-01 | b3ff031 | new: design-map, improve-codebase-architecture |
| 2.21.1 | v2.7.1 | 2026-09-01 | 220f5e3 | patch |
| 2.21.2 | v2.7.2 | 2026-09-01 | 2036ee4 | patch |
| 2.21.3 | v2.8.0 | 2026-09-01 | 2dacebe | patch |
| 2.21.4 | v2.9.0 | 2026-09-02 | eb29116 | patch |
| 2.21.5 | v2.9.1 | 2026-09-03 | 772c8be | patch |
| 2.21.6 | v2.9.2 | 2026-09-03 | ffd4e4e | patch |
| 2.21.7 | v2.9.3 | 2026-09-03 | 386219a | patch |
| 2.21.8 | v2.9.4 | 2026-09-03 | eb2b41f | patch |
| 2.21.9 | v2.9.5 | 2026-09-03 | 6ad662a | patch |
| 2.21.10 | v2.9.6 | 2026-09-03 | f557220 | patch |
| 3.0.0 | v3.0.0 | 2026-09-04 | ca85d1d | major |
| 3.0.1 | v3.1.0 | 2026-09-04 | 9e24a83 | patch |
| 3.0.2 | v3.2.0 | 2026-09-04 | 610cb34 | patch |
| 3.0.3 | v3.3.0 | 2026-09-04 | 48d994e | patch |
| 3.0.4 | v3.4.0 | 2026-09-06 | dcc6d6f | patch |
| 3.0.5 | v3.4.1 | 2026-09-06 | 2c6c433 | patch |
| 3.1.0 | v5.0.0 | 2026-09-06 | 083be7d | new: autocode-board |
| 3.1.1 | v5.0.1 | 2026-09-07 | bd987bb | patch |
| 3.1.2 | v5.0.2 | 2026-09-07 | 0d29754 | patch |
| 3.1.3 | v5.1.0 | 2026-09-07 | adea7b7 | patch |
| 3.1.4 | v5.2.0 | 2026-09-07 | 00548bf | patch |
| 3.1.5 | v5.3.0 | 2026-09-07 | e5136c4 | patch |
| 3.1.6 | v5.4.0 | 2026-09-08 | adb1c74 | patch |
| 3.1.7 | v5.4.1 | 2026-09-09 | 5d8fa6b | patch |
| 3.1.8 | v5.4.2 | 2026-09-09 | 55598e2 | patch |
| 3.1.9 | v5.4.3 | 2026-09-10 | 382a801 | patch |
| 3.1.10 | v5.5.0 | 2026-09-18 | 8f0abbb | patch |
| 3.1.11 | v5.6.0 | 2026-09-18 | c37c4c0 | patch |
| 3.1.12 | v5.6.1 | 2026-09-19 | f31fb48 | patch |
| 4.0.0 | v6.0.0 | 2026-09-21 | b305191 | major |
| 4.0.1 | v6.1.0 | 2026-09-22 | 3b1402e | patch |
| 4.0.2 | v6.1.1 | 2026-09-22 | 0ad32a8 | patch |
| 4.0.3 | v6.1.2 | 2026-10-22 | 7e6b25f | patch |
| 4.0.4 | v6.2.0 | 2026-10-22 | 6e2f508 | patch |
| 4.1.0 | v6.3.0 | 2026-10-31 | 4aa65fa | new: rust-port |
| 4.2.0 | v6.4.0 | 2026-11-05 | 1d97806 | new: qa-gate, review-gate |
| 4.3.0 | v6.4.1 | 2026-11-17 | b0203ae | new: pr, research, retro, writing-for-agents |
| 4.3.1 | v7.0.0 | 2026-11-18 | 2e7e015 | patch |
| 4.4.0 | v7.1.0 | 2026-11-18 | d01da8c | new: hc-workers |
| 4.4.1 | v7.2.0 | 2026-11-19 | 55b765c | patch |
| 4.5.0 | v7.3.0 | 2026-11-20 | 80c3f53 | new: pr-visual |
| 4.5.1 | v7.3.1 | 2026-11-20 | bbac7af | patch |
| 4.5.2 | v7.3.2 | 2026-11-20 | ea48890 | patch |
| 4.5.3 | v7.3.3 | 2026-11-20 | e287e75 | patch |
| 4.5.4 | v7.3.4 | 2026-11-20 | 1be171d | patch |
| 4.6.0 | v7.3.7 | 2026-11-25 | 875d132 | new: rust-rewrite |
| 5.0.0 | v7.4.0 | 2026-11-26 | 30b1111 | major |
| 5.0.1 | v9.1.0 | 2026-11-30 | b235a2e | patch |
| 5.1.0 | v9.2.0 | 2026-12-03 | 7d936a1 | new: html-plan, matt-fix |
| 5.1.1 | v9.6.1 | 2026-12-07 | 6816ea9 | patch |
| 5.1.2 | v9.6.2 | 2026-12-07 | 77a5bdb | patch |
| 5.1.3 | v9.6.3 | 2026-12-08 | 5c1667d | patch |
| 5.1.4 | v9.6.4 | 2026-12-08 | 2773a81 | patch |
| 5.1.5 | v10.0.0 | 2026-12-13 | a1b7f80 | patch |
| 5.2.0 | v10.1.0 | 2026-12-13 | 2ba1322 | new: pair-loop |
| 5.2.1 | v10.1.1 | 2026-12-14 | e33b301 | patch |
| 5.2.2 | v10.1.3 | 2026-12-16 | dbd4fc8 | patch |
