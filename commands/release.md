---
description: "Release weed-harness: merge the open PR into main; the Release workflow picks the version, tags and publishes; then update this PC's Claude Code and Codex installs."
argument-hint: "[PR number]  [--major]"
---

# Release

Every push to main is a release (`.github/workflows/release.yml`). The version comes
from `scripts/next-version.mjs`: **major** only when the user says the way the harness
works changed (`--major`), **minor** when a skill directory under `runtime/skills` is
new, **patch** for everything else.

1. Find the PR: the argument, else `gh pr view` for the current branch. Require its
   checks green (`gh pr checks`); a red check stops here with its name.
2. `--major` → add an empty commit with `[major]` in its message to the PR branch and
   push it. Never pick major on your own.
3. `gh pr merge <n> --squash --delete-branch`. With `--major`, keep `[major]` in the
   squash message body.
4. Wait for the Release run on main (`gh run list --workflow Release --limit 1`,
   `gh run watch <id>`). A failed run stops here with its log tail.
5. Update this PC: `claude plugin marketplace update weed-plugins && claude plugin update weed-harness@weed-plugins`.
   Codex and other PCs follow at their next session start (`hooks/auto-update.sh`).
6. Report: the version, the release URL (`gh release view v<version> --json url`), and
   that open sessions need a restart to load it.
