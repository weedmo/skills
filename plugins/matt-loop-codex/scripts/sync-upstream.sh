#!/usr/bin/env bash
# Sync vendored Matt Pocock skills from mattpocock/skills into this plugin.
#
# Usage: sync-upstream.sh [upstream-checkout-dir]
#   Without an argument, clones a fresh shallow copy of the upstream repo.
#
# Only the skills listed in SKILLS are managed, in both plugin roots
# (plugins/matt-loop-codex and plugins/matt-loop-claude). matt-design, matt-auto and
# pr-babysit (with its routed merge-conflicts reference) are weedmo-authored and never touched.
# The upstream commit is recorded in mattpocock.lock.json for provenance.
set -euo pipefail

REPO_URL="https://github.com/mattpocock/skills.git"
PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLAUDE_DIR="$(cd "$PLUGIN_DIR/../matt-loop-claude" && pwd)"
# Both plugin roots carry the vendored skills.
DESTS=("$PLUGIN_DIR/skills" "$CLAUDE_DIR/skills")
LOCK="$PLUGIN_DIR/mattpocock.lock.json"
PY="$(command -v python3 || command -v python)"

# Only skills a loop in this repo loads and follows are listed.
SKILLS=(
  codebase-design
  diagnosing-bugs
  domain-modeling
  grilling
  improve-codebase-architecture
  pr
  tdd
  writing-for-agents
)

# Vendored skills that talk with the user: Claude Code (2.1.337+) must not send them to
# the background, so `background: false` is added to their frontmatter after each copy.
INTERACTIVE=(
  grilling
  improve-codebase-architecture
)

UPSTREAM="${1:-}"
CLEANUP=""
if [ -z "$UPSTREAM" ]; then
  CLEANUP="$(mktemp -d)"
  UPSTREAM="$CLEANUP/mattpocock-skills"
  git clone --depth 1 --quiet "$REPO_URL" "$UPSTREAM"
fi
trap '[ -n "$CLEANUP" ] && rm -rf "$CLEANUP"' EXIT

COMMIT="$(git -C "$UPSTREAM" rev-parse HEAD)"
missing=0
synced=()
for s in "${SKILLS[@]}"; do
  src=""
  for cat in "$UPSTREAM"/skills/*/; do
    [ -d "$cat$s" ] && src="$cat$s" && break
  done
  if [ -z "$src" ]; then
    echo "WARN: skill '$s' not found upstream - left as-is" >&2
    missing=1
    continue
  fi
  for DEST in "${DESTS[@]}"; do
    rm -rf "${DEST:?}/$s"
    cp -r "$src" "$DEST/$s"
  done
  synced+=("$s")
done

for s in "${INTERACTIVE[@]}"; do
  for DEST in "${DESTS[@]}"; do
    f="$DEST/$s/SKILL.md"
    [ -f "$f" ] || continue
    "$PY" - "$f" <<'EOF'
import re, sys
path = sys.argv[1]
text = open(path, encoding="utf-8").read()
m = re.match(r"---\n(.*?\n)---\n", text, re.S)
if m and not re.search(r"^background:", m.group(1), re.M):
    text = "---\n" + m.group(1) + "background: false\n" + text[m.end(1):]
    open(path, "w", encoding="utf-8").write(text)
EOF
  done
done

"$PY" - "$LOCK" "$REPO_URL" "$COMMIT" "${synced[@]}" <<'EOF'
import json, sys
lock, repo, commit, skills = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
with open(lock, "w") as f:
    json.dump({"repo": repo, "commit": commit, "skills": skills}, f, indent=2)
    f.write("\n")
EOF

echo "Synced ${#synced[@]} skills from mattpocock/skills @ ${COMMIT:0:12}"
[ "$missing" -eq 0 ] || exit 3
