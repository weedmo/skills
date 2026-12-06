#!/usr/bin/env bash
# SessionStart hook: keep required skills auto-updated.
#  - graft (npm): ensure the code-context-graph CLI, upgrade it once a day,
#    register its MCP server for Claude Code (user scope) + Codex, and build
#    the current repo's graft/ index in the background when it is missing.
#  - superpowers plugin: best-effort `claude plugin update`.
#  - weed-plugins (claude): best-effort `claude plugin update` for the three
#    plugins installed from this repo's marketplace.
#  - weed-plugins (codex): refresh the marketplace snapshot and re-add the
#    loop plugins when they are installed natively.
#  - weed-plugins (opencode): re-run the repo installer from the marketplace
#    clone when plugin versions change (no plugin marketplace in opencode).
#  - weed-plugins codex skills: legacy file-sync fallback, only when the
#    codex plugins are NOT installed natively.
#  - unlazy (npx skills): ensure the loops' gate skill is present; update it
#    at most once a day.
#  - this hook's own ~/.claude/hooks copy: refreshed from the marketplace clone.
#  - pstack (claude / codex): keep an installed pstack on the commit pinned in
#    pstack.lock.json; no daily upstream update. Installing is the repo
#    installer's job.
# Must never break session startup: all failures are swallowed, always exit 0.
set +e

PY="$(command -v python3 || command -v python)"

# --- graft: the code-context graph backbone (see CLAUDE.md). `graft build` is
# local and free (no LLM key); the MCP server refreshes the graph before each
# query, so no watcher is needed. ---
if command -v npm >/dev/null 2>&1; then
  if ! command -v graft >/dev/null 2>&1; then
    timeout 120 npm install -g @nanonets/graft >/dev/null 2>&1 && echo "[auto-update] graft installed"
  else
    stamp="$HOME/.agents/.graft-update-stamp"
    today="$(date +%Y-%m-%d)"
    if [ "$(cat "$stamp" 2>/dev/null)" != "$today" ]; then
      mkdir -p "$HOME/.agents"
      timeout 120 graft upgrade >/dev/null 2>&1 && printf '%s\n' "$today" > "$stamp"
    fi
  fi
fi
if command -v graft >/dev/null 2>&1; then
  # MCP registration — Claude Code user scope (every repo) and Codex.
  if command -v claude >/dev/null 2>&1 && [ -n "$PY" ] && \
     ! "$PY" -c "import json,sys;sys.exit(0 if 'graft' in json.load(open('$HOME/.claude.json')).get('mcpServers',{}) else 1)" 2>/dev/null; then
    claude mcp add --scope user graft -- graft mcp >/dev/null 2>&1 && echo "[auto-update] graft MCP registered (claude)"
  fi
  if [ -d "$HOME/.codex" ] && ! grep -q '^\[mcp_servers\.graft\]' "$HOME/.codex/config.toml" 2>/dev/null; then
    printf '\n[mcp_servers.graft]\ncommand = "graft"\nargs = ["mcp"]\n' >> "$HOME/.codex/config.toml" && echo "[auto-update] graft MCP registered (codex)"
  fi
  # Repo index — build once per repo, in the background so startup never waits.
  ROOT="$(git rev-parse --show-toplevel 2>/dev/null)"
  if [ -n "$ROOT" ] && [ ! -d "$ROOT/graft" ]; then
    (cd "$ROOT" && nohup graft build . >/dev/null 2>&1 &)
    echo "[auto-update] graft index building for $ROOT"
  fi
fi

# --- superpowers plugin: best-effort update (no-op if command unsupported) ---
command -v claude >/dev/null 2>&1 && claude plugin update superpowers@claude-plugins-official >/dev/null 2>&1

# --- pstack: matt-fix, the loops' no-comments pass and pr-visual statecharts ---
# Pinned to the commit in pstack.lock.json (weed-plugins marketplace clone); a
# lock bump arrives as a reviewed weed-plugins PR. Never follows upstream main.
# When the installed marketplace is on another ref, re-pin: remove, add at the
# locked SHA, install. A marker keeps a half-done re-pin retrying next session.
plock="$HOME/.claude/plugins/marketplaces/weed-plugins/pstack.lock.json"
if [ -f "$plock" ] && [ -n "$PY" ]; then
  read -r prepo psha <<<"$("$PY" -c "import json,sys;d=json.load(open(sys.argv[1]));print(d['repo'],d['commit'])" "$plock" 2>/dev/null)"
  mkdir -p "$HOME/.agents"
  ccfg="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
  marker="$HOME/.agents/.pstack-claude-repin"
  if [ -n "$psha" ] && command -v claude >/dev/null 2>&1 && \
     { [ -f "$marker" ] || grep -q 'pstack@pstack-claude' "$ccfg/plugins/installed_plugins.json" 2>/dev/null; }; then
    cur="$("$PY" -c "import json,sys;print(json.load(open(sys.argv[1])).get('pstack-claude',{}).get('source',{}).get('ref',''))" "$ccfg/plugins/known_marketplaces.json" 2>/dev/null)"
    if [ "$cur" != "$psha" ] || [ -f "$marker" ]; then
      : > "$marker"
      timeout 60 claude plugin marketplace remove pstack-claude >/dev/null 2>&1
      timeout 120 claude plugin marketplace add "$prepo@$psha" >/dev/null 2>&1 && \
        timeout 120 claude plugin install pstack@pstack-claude >/dev/null 2>&1 && \
        rm -f "$marker" && echo "[auto-update] pstack pinned to ${psha:0:12} (claude)"
    fi
  fi
  cxh="${CODEX_HOME:-$HOME/.codex}"
  marker="$HOME/.agents/.pstack-codex-repin"
  if [ -n "$psha" ] && command -v codex >/dev/null 2>&1 && \
     { [ -f "$marker" ] || [ -d "$cxh/plugins/cache/pstack-claude" ]; }; then
    cur="$("$PY" -c "
import re,sys
t=open(sys.argv[1]).read()
m=re.search(r'^\[marketplaces\.pstack-claude\]\n((?:(?!\[).*\n?)*)',t,re.M)
r=re.search(r'^ref\s*=\s*\"([^\"]*)\"',m.group(1),re.M) if m else None
print(r.group(1) if r else '')" "$cxh/config.toml" 2>/dev/null)"
    if [ "$cur" != "$psha" ] || [ -f "$marker" ]; then
      : > "$marker"
      timeout 60 codex plugin marketplace remove pstack-claude >/dev/null 2>&1
      timeout 120 codex plugin marketplace add "$prepo" --ref "$psha" >/dev/null 2>&1 && \
        timeout 120 codex plugin add pstack@pstack-claude >/dev/null 2>&1 && \
        rm -f "$marker" && echo "[auto-update] pstack pinned to ${psha:0:12} (codex)"
    fi
  fi
fi

# --- weed-plugins (opencode): opencode has no plugin marketplace, so re-run
# the repo installer from the marketplace clone whenever plugin versions
# change. The installer handles skill-name normalization, routing agents,
# and slash commands. A version stamp keeps quiet sessions fast.
MP="$HOME/.claude/plugins/marketplaces/weed-plugins"
OC="$HOME/.config/opencode"
if [ -d "$MP" ] && [ -d "$OC" ] && command -v node >/dev/null 2>&1; then
  ver="$(node -e "const m=require('$MP/.claude-plugin/marketplace.json');console.log(m.plugins.map(p=>p.name+'@'+p.version).join(','))" 2>/dev/null)"
  stamp_file="$OC/.weed-plugins-version"
  if [ -n "$ver" ] && [ "$ver" != "$(cat "$stamp_file" 2>/dev/null)" ]; then
    inst="$MP/scripts/install.mjs"; [ -f "$inst" ] || inst="$MP/bin/install.mjs"  # bin/ before 9.2.3
    if node "$inst" --platforms opencode --plugins all >/dev/null 2>&1; then
      printf '%s\n' "$ver" > "$stamp_file"
      echo "[auto-update] opencode skills refreshed ($ver)"
    fi
  fi
fi

# --- weed-plugins skills for codex: legacy file-sync fallback. Only runs when
# the codex plugins are NOT installed natively (the plugin cache path above
# supersedes this and file copies would show up as duplicate skills).
# Syncs the shared runtime (root skills/, minus the Claude-only ones) and both
# loop plugins so matt-auto / autocode find loop-report next to them.
MPC="$HOME/.claude/plugins/marketplaces/weed-plugins"
DST="$HOME/.codex/skills"
if [ -d "$MPC" ] && [ -d "$DST" ] && [ ! -d "$HOME/.codex/plugins/cache/weed-plugins" ]; then
  for SRC in "$MPC/skills" "$MPC/plugins/matt-loop-codex/skills" "$MPC/plugins/auto-loop-codex/skills"; do
    [ -d "$SRC" ] || continue
    for d in "$SRC"/*/; do
      s="$(basename "$d")"
      case "$s" in setup) continue ;; esac
      [ -f "$d/SKILL.md" ] || continue
      if ! diff -rq "$d" "$DST/$s" >/dev/null 2>&1; then
        rm -rf "${DST:?}/$s"
        cp -r "$d" "$DST/$s"
        echo "[auto-update] codex skill $s refreshed"
      fi
    done
  done
fi

# --- unlazy: the loops' completion-gate skill (see skills/loop-gates). Not
# vendored; `npx skills add` links it into ~/.agents/skills and the per-CLI
# skill dirs. Ensure present, then update at most once a day.
if command -v npx >/dev/null 2>&1; then
  present=""
  for d in "$HOME/.claude/skills/unlazy" "$HOME/.codex/skills/unlazy" "$HOME/.agents/skills/unlazy"; do
    [ -f "$d/scripts/gate-check.mjs" ] && present=1 && break
  done
  if [ -z "$present" ]; then
    timeout 90 npx --yes skills add Leonxlnx/unlazy -g -y >/dev/null 2>&1 && echo "[auto-update] unlazy installed"
  else
    stamp="$HOME/.agents/.unlazy-update-stamp"
    today="$(date +%Y-%m-%d)"
    if [ "$(cat "$stamp" 2>/dev/null)" != "$today" ]; then
      timeout 90 npx --yes skills update unlazy -g -y >/dev/null 2>&1 && printf '%s\n' "$today" > "$stamp"
    fi
  fi
fi


# --- this hook: /setup copies it to ~/.claude/hooks once. Refresh that copy
# from the marketplace clone so later hook changes reach it (next session). ---
hook_src="$HOME/.claude/plugins/marketplaces/weed-plugins/hooks/auto-update.sh"
hook_dst="$HOME/.claude/hooks/auto-update.sh"
if [ -f "$hook_src" ] && [ -f "$hook_dst" ] && ! cmp -s "$hook_src" "$hook_dst"; then
  cp "$hook_src" "$hook_dst.tmp" && chmod +x "$hook_dst.tmp" && mv "$hook_dst.tmp" "$hook_dst" && \
    echo "[auto-update] auto-update hook refreshed"
fi

exit 0
