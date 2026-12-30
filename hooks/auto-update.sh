#!/usr/bin/env bash
# SessionStart hook: keep this PC on the released weed-harness and its tools.
#  1. Codex: update the weed-plugins marketplace (a git one through codex, a local clone
#     by fast-forward) and re-add the plugin when it changed (Claude Code updates its own).
#  2. pstack (claude / codex): install the kept skills from weed-plugins at the released
#     version, and remove the full pstack-claude plugin they replace.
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

# --- 2. pstack from weed-plugins ---
# plugins/pstack holds only the skills weed-harness uses. It is installed first and the
# full pstack-claude plugin removed after, so a failure leaves a working pstack behind.
manifest_version() { "$PY" -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$1" 2>/dev/null; }
ccfg="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
want="$([ -n "$PY" ] && manifest_version "$MP/plugins/pstack/.claude-plugin/plugin.json")"
if [ -n "$want" ] && command -v claude >/dev/null 2>&1; then
  read -r have old <<<"$("$PY" - "$ccfg/plugins" <<'PY'
import json, sys
def load(name):
    try:
        return json.load(open(f'{sys.argv[1]}/{name}'))
    except Exception:
        return {}
rows = load('installed_plugins.json').get('plugins', {}).get('pstack@weed-plugins') or [{}]
print(rows[0].get('version') or 'none', 'yes' if 'pstack-claude' in load('known_marketplaces.json') else 'no')
PY
)"
  verb=update; [ "$have" = "none" ] && verb=install
  if [ "$have" = "$want" ]; then
    :
  elif timeout 120 claude plugin "$verb" pstack@weed-plugins </dev/null >/dev/null 2>&1; then
    have="$want"; echo "[auto-update] pstack $want installed (claude)"
  else
    fail "claude plugin $verb pstack; retried next session"
  fi
  if [ "$have" = "$want" ] && [ "$old" = "yes" ]; then
    timeout 60 claude plugin marketplace remove pstack-claude </dev/null >/dev/null 2>&1 && \
      echo "[auto-update] full pstack-claude plugin removed (claude)" || fail "remove pstack-claude (claude); retried next session"
  fi
fi
if [ "${CODEX_HAS:-no}" = "yes" ]; then
  mkt="$CODEX_MKT"; [ "$CODEX_KIND" = "git" ] && mkt="$CODEX_DIR/.tmp/marketplaces/weed-plugins"
  old_codex_pstack() { grep -Eq '^\[(marketplaces\.pstack-claude|plugins\."pstack@pstack-claude")\]' "$CODEX_CFG"; }
  want="$(manifest_version "$mkt/plugins/pstack/.codex-plugin/plugin.json")"
  cache="$CODEX_DIR/plugins/cache/weed-plugins/pstack/$want"
  if [ -n "$want" ] && [ ! -d "$cache" ]; then
    timeout 120 codex plugin add pstack@weed-plugins </dev/null >/dev/null 2>&1 && \
      echo "[auto-update] pstack $want installed (codex)" || fail "codex plugin add pstack; retried next session"
  fi
  if [ -n "$want" ] && [ -d "$cache" ] && old_codex_pstack; then
    timeout 60 codex plugin remove pstack@pstack-claude </dev/null >/dev/null 2>&1
    timeout 60 codex plugin marketplace remove pstack-claude </dev/null >/dev/null 2>&1
    old_codex_pstack && \
      fail "remove pstack-claude (codex); retried next session" || echo "[auto-update] full pstack-claude plugin removed (codex)"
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
