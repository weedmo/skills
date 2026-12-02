# deliver.py (Codex, OpenCode)

- `probe` runs once, early in the loop, before its first gate (the page need not exist yet), so the user learns *before* the gate whether the page will open by itself. `publish` runs after every regeneration. `show` reports the current route without doing anything — for a status command or a fresh context that has no publish answer in memory.
- The answer is one JSON line on stdout: `{"route": "open|path", "url", "bin", "reason"}`. Relay it as-is to the user or the calling loop — "opened + path", or the path plus `reason`. Exit code 0 means answered (a page nobody could open is an answer, not an error); 1 means the page file is missing.
- The script opens the page once with the system opener (`xdg-open`, `open` on macOS; `--bin` or `LOOP_REPORT_OPEN_BIN` names another), falls back to the path when there is no opener, no display, or the opener fails, and keeps that in `<dir>/<slug>.delivery.json`. Nothing else reads or writes that file. Under Herdr the opener can show the page in its Artifact panel; that is the machine's handler, not this script's concern.
- Later publishes never reopen the page: it reloads itself on its auto-refresh poll. A failed open is retried on the next publish.

After touching `deliver.py`, run `tests/test_deliver.py` (it drives the script against a fake opener).
