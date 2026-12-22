---
name: setup
description: "Claude Code 전용 weed-harness 사용자 환경 셋업 — 터미널 UI(statusLine HUD)와 기본 설정(custom hooks 등록: language-rule, auto-update)만 담당. 스킬/플러그인 설치는 하지 않음. 멱등(idempotent)이라 여러 번 실행해도 안전. 트리거: '/setup', 'setup hud', 'setup hooks', 'statusLine 등록'."
background: false
---

# weed-harness setup

Registers the user-level settings a Claude Code plugin cannot register itself: the
status line and two hooks. Claude Code only. It installs no skills or plugins; send such
a request to `/plugin install`.

Run the script beside this file with the part the user asked for, show its output, and
say what was installed, already there or failed:

```bash
bash "<this-directory>/install.sh" [all|hud|hooks|status]   # default: all; status writes nothing
```

- `hud` copies `hud/weed-hud.mjs` to `~/.claude/hud/` and registers it as `statusLine`.
  A status line another tool manages is left alone with a warning; do not override it.
- `hooks` copies and registers `language-rule.sh` (UserPromptSubmit) and
  `auto-update.sh` (SessionStart). They are opt-in, so the plugin does not load them by
  itself. What auto-update does is listed at the top of `hooks/auto-update.sh`.

Running it again is safe: it changes only what differs, and never touches `env` or
`permissions`. Changes apply after Claude Code restarts; the status line then shows
`[weed#X.Y.Z]`.
