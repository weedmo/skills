#!/usr/bin/env bash
# SessionStart hook: keep this PC on the released weed-harness and its tools.
#  1. Codex: update the weed-plugins marketplace (a git one through codex, a local clone
#     by fast-forward) and re-add the plugin when it changed (Claude Code updates its own).
#  2. pstack (claude / codex): keep it on the commit pinned in pstack.lock.json.
#  3. graft: CLI present and upgraded once a day, MCP registered, repo index built.
#  4. this hook's ~/.claude/hooks copy: refreshed from the marketplace clone.
# Never breaks session startup: every failure prints one line and the hook exits 0.
set +e

PY="$(command -v python3 || command -v python)"
MP="$HOME/.claude/plugins/marketplaces/weed-plugins"
mkdir -p "$HOME/.agents"
fail() { echo "[auto-update] ✗ $1"; }
today="$(date +%Y-%m-%d)"
daily() { [ "$(cat "$HOME/.agents/.$1-stamp" 2>/dev/null)" != "$today" ]; }
stamp() { printf '%s\n' "$today" > "$HOME/.agents/.$1-stamp"; }

# --- 1. Codex marketplace sync ---
CODEX_DIR="${CODEX_HOME:-$HOME/.codex}"
CODEX_CFG="$CODEX_DIR/config.toml"
if [ -n "$PY" ] && [ -f "$CODEX_CFG" ] && command -v codex >/dev/null 2>&1; then
  read -r CODEX_KIND CODEX_HAS CODEX_MKT <<<"$("$PY" - "$CODEX_CFG" <<'PY'
import sys, tomllib
try:
    c = tomllib.load(open(sys.argv[1], 'rb'))
except Exception:
    c = {}
m = c.get('marketplaces', {}).get('weed-plugins', {})
has = 'weed-harness@weed-plugins' in c.get('plugins', {})
print(m.get('source_type', 'none'), 'yes' if has else 'no', m.get('source', ''))
PY
)"
  if [ "$CODEX_KIND" = "git" ]; then
    if timeout 30 codex plugin marketplace upgrade weed-plugins </dev/null >/dev/null 2>&1; then
      ver="$("$PY" -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$CODEX_DIR/.tmp/marketplaces/weed-plugins/.codex-plugin/plugin.json" 2>/dev/null)"
      if [ -z "$ver" ]; then
        fail "Codex marketplace snapshot has no readable version"
      elif [ ! -d "$CODEX_DIR/plugins/cache/weed-plugins/weed-harness/$ver" ] && [ "$CODEX_HAS" = "yes" ]; then
        timeout 120 codex plugin add weed-harness@weed-plugins </dev/null >/dev/null 2>&1 && \
          echo "[auto-update] Codex weed-harness updated to $ver" || fail "codex plugin add weed-harness; retried next session"
      fi
    else
      fail "codex plugin marketplace upgrade weed-plugins; retried next session"
    fi
  elif [ "$CODEX_KIND" = "local" ] && [ -d "$CODEX_MKT/.git" ]; then
    before="$(git -C "$CODEX_MKT" rev-parse HEAD 2>/dev/null)"
    pending="$HOME/.agents/.codex-weed-harness-pending"
    if timeout 30 git -C "$CODEX_MKT" fetch -q origin 2>/dev/null && \
       [ "$(git -C "$CODEX_MKT" branch --show-current)" = "main" ] && \
       [ -z "$(git -C "$CODEX_MKT" status --porcelain)" ] && \
       git -C "$CODEX_MKT" merge -q --ff-only origin/main 2>/dev/null; then
      [ "$before" != "$(git -C "$CODEX_MKT" rev-parse HEAD)" ] && : > "$pending"
      if [ -f "$pending" ] && [ "$CODEX_HAS" = "yes" ]; then
        timeout 120 codex plugin add weed-harness@weed-plugins >/dev/null 2>&1 && rm -f "$pending" && \
          echo "[auto-update] Codex weed-harness updated" || fail "codex plugin add weed-harness; retried next session"
      fi
    else
      fail "Codex marketplace clone $CODEX_MKT is not a clean main that fast-forwards; update it by hand"
    fi
  fi
fi

# --- 2. pstack pinned to pstack.lock.json ---
plock="$MP/pstack.lock.json"
if [ -f "$plock" ] && [ -n "$PY" ]; then
  read -r prepo psha <<<"$("$PY" -c "import json,sys;d=json.load(open(sys.argv[1]));print(d['repo'],d['commit'])" "$plock" 2>/dev/null)"
  ccfg="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
  if [ -n "$psha" ] && command -v claude >/dev/null 2>&1; then
    cur="$("$PY" -c "import json,sys;print(json.load(open(sys.argv[1])).get('pstack-claude',{}).get('source',{}).get('ref',''))" "$ccfg/plugins/known_marketplaces.json" 2>/dev/null)"
    marker="$HOME/.agents/.pstack-claude-repin"
    if [ "$cur" != "$psha" ] || [ -f "$marker" ]; then
      : > "$marker"
      timeout 60 claude plugin marketplace remove pstack-claude >/dev/null 2>&1
      { timeout 120 claude plugin marketplace add "$prepo@$psha" && timeout 120 claude plugin install pstack@pstack-claude; } >/dev/null 2>&1 && rm -f "$marker" && \
        echo "[auto-update] pstack pinned to ${psha:0:12} (claude)" || fail "pstack pin (claude); retried next session"
    fi
  fi
  cxh="${CODEX_HOME:-$HOME/.codex}"
  if [ -n "$psha" ] && command -v codex >/dev/null 2>&1; then
    cur="$("$PY" -c "
import re,sys
t=open(sys.argv[1]).read()
m=re.search(r'^\[marketplaces\.pstack-claude\]\n((?:(?!\[).*\n?)*)',t,re.M)
r=re.search(r'^ref\s*=\s*\"([^\"]*)\"',m.group(1),re.M) if m else None
print(r.group(1) if r else '')" "$cxh/config.toml" 2>/dev/null)"
    marker="$HOME/.agents/.pstack-codex-repin"
    if [ "$cur" != "$psha" ] || [ -f "$marker" ]; then
      : > "$marker"
      timeout 60 codex plugin marketplace remove pstack-claude >/dev/null 2>&1
      { timeout 120 codex plugin marketplace add "$prepo" --ref "$psha" && timeout 120 codex plugin add pstack@pstack-claude; } >/dev/null 2>&1 && rm -f "$marker" && \
        echo "[auto-update] pstack pinned to ${psha:0:12} (codex)" || fail "pstack pin (codex); retried next session"
    fi
  fi
fi

# --- 3. graft: the code-context graph (see CLAUDE.md) ---
if command -v npm >/dev/null 2>&1; then
  if ! command -v graft >/dev/null 2>&1; then
    timeout 120 npm install -g @nanonets/graft >/dev/null 2>&1 && echo "[auto-update] graft installed" || fail "graft install"
  elif daily graft-update; then
    timeout 120 graft upgrade >/dev/null 2>&1 && stamp graft-update || fail "graft upgrade"
  fi
fi
if command -v graft >/dev/null 2>&1; then
  if command -v claude >/dev/null 2>&1 && [ -n "$PY" ] && \
     ! "$PY" -c "import json,sys;sys.exit(0 if 'graft' in json.load(open('$HOME/.claude.json')).get('mcpServers',{}) else 1)" 2>/dev/null; then
    claude mcp add --scope user graft -- graft mcp >/dev/null 2>&1 && echo "[auto-update] graft MCP registered (claude)" || fail "graft MCP (claude)"
  fi
  if [ -d "$HOME/.codex" ] && ! grep -q '^\[mcp_servers\.graft\]' "$HOME/.codex/config.toml" 2>/dev/null; then
    printf '\n[mcp_servers.graft]\ncommand = "graft"\nargs = ["mcp"]\n' >> "$HOME/.codex/config.toml" && echo "[auto-update] graft MCP registered (codex)"
  fi
  ROOT="$(git rev-parse --show-toplevel 2>/dev/null)"
  if [ -n "$ROOT" ] && [ ! -d "$ROOT/graft" ]; then
    (cd "$ROOT" && nohup graft build . >/dev/null 2>&1 &)
    echo "[auto-update] graft index building for $ROOT"
  fi
fi

# --- 4. this hook ---
hook_src="$MP/hooks/auto-update.sh"
hook_dst="$HOME/.claude/hooks/auto-update.sh"
if [ -f "$hook_src" ] && [ -f "$hook_dst" ] && ! cmp -s "$hook_src" "$hook_dst"; then
  cp "$hook_src" "$hook_dst.tmp" && chmod +x "$hook_dst.tmp" && mv "$hook_dst.tmp" "$hook_dst" && \
    echo "[auto-update] auto-update hook refreshed" || fail "hook refresh"
fi

exit 0
