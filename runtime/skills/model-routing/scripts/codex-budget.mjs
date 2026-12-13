#!/usr/bin/env node
// Codex plan budget for gate-route and pr-visual. Local files only, no network.
//   status  ok=false when the newest rate-limit snapshot Codex wrote to its session
//           rollouts (~/.codex/sessions/**/rollout-*.jsonl, token_count events) is at or
//           above the cap on any live window, or while a recorded usage-limit error is
//           unexpired (until the window's resets_at, else pause_hours_after_limit).
//   record  read a failed `codex exec` stderr/output; on a usage-limit error, store the
//           hit and the used_percent seen just before it. That percentage is the
//           allowance this machine actually reaches, so the cap is scaled to it.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TABLE_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'references', 'gate-routes.json');
const loadTable = () => JSON.parse(readFileSync(TABLE_PATH, 'utf8'));
const DEFAULTS = { cap_pct: 90, window_days: 7, pause_hours_after_limit: 5 };
const settings = (table) => ({ ...DEFAULTS, ...(table.codex_budget || {}) });

export const sessionsDir = (env = process.env) => join(env.CODEX_HOME || join(homedir(), '.codex'), 'sessions');

function rolloutFiles(dir, since) {
  const out = [];
  const walk = (d) => {
    let entries;
    try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/^rollout-.*\.jsonl$/.test(e.name)) {
        const m = statSync(p).mtimeMs;
        if (m >= since) out.push({ p, m });
      }
    }
  };
  walk(dir);
  return out.sort((a, b) => b.m - a.m).map((f) => f.p);
}

// Newest token_count event that carries rate_limits, across recent rollouts.
export function latestSnapshot({ dir = sessionsDir(), now = Date.now(), days = 7 } = {}) {
  let best = null;
  for (const file of rolloutFiles(dir, now - days * 86400000)) {
    let text;
    try { text = readFileSync(file, 'utf8'); } catch { continue; }
    for (const line of text.split('\n')) {
      if (!line.includes('"token_count"') || !line.includes('rate_limits')) continue;
      let ev;
      try { ev = JSON.parse(line); } catch { continue; }
      const p = ev.payload;
      if (ev.type !== 'event_msg' || p?.type !== 'token_count' || !p.rate_limits) continue;
      const at = Date.parse(ev.timestamp ?? '') || 0;
      if (!best || at > best.at) best = { at, limits: p.rate_limits, file };
    }
    if (best) break; // files are newest first; the newest file with a snapshot wins
  }
  return best;
}

// Highest used_percent over the windows that have not reset yet.
export function usedPercent(limits, now = Date.now()) {
  let top = null;
  for (const name of ['primary', 'secondary']) {
    const w = limits?.[name];
    if (!w || typeof w.used_percent !== 'number') continue;
    if (w.resets_at && w.resets_at * 1000 <= now) continue;
    if (!top || w.used_percent > top.pct) top = { pct: w.used_percent, window: name, window_minutes: w.window_minutes ?? null, resets_at: w.resets_at ?? null };
  }
  return top;
}

export function statePath(env = process.env) {
  if (env.CODEX_BUDGET_STATE) return env.CODEX_BUDGET_STATE;
  return join(env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'weed-harness', 'codex-budget.json');
}
export function readState(path = statePath()) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return {}; }
}

// Codex's wording for an exhausted plan ("You've hit your usage limit"), not a retry.
const LIMIT = /hit your usage limit|usage limit|usage_limit_reached|credits depleted|out of credits/i;
export const isLimitError = (text) => LIMIT.test(String(text ?? ''));

export function recordLimit({ snapshot, now = Date.now(), path = statePath() } = {}) {
  const state = readState(path);
  state.limit_hit_at = new Date(now).toISOString();
  const top = snapshot ? usedPercent(snapshot.limits, now) : null;
  state.limit_until = top?.resets_at ? new Date(top.resets_at * 1000).toISOString() : null;
  // A limit hit below 100% means the local snapshot lags the plan; learn that ceiling.
  if (top && top.pct > 0 && top.pct < 100) state.learned_limit_pct = top.pct;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(state, null, 2) + '\n');
  return state;
}

export function budgetStatus({ table = loadTable(), env = process.env, snapshot, state, now = Date.now() } = {}) {
  const s = settings(table);
  const st = state ?? readState(statePath(env));
  const hit = Date.parse(st.limit_hit_at ?? '');
  const until = Date.parse(st.limit_until ?? '') || (hit ? hit + s.pause_hours_after_limit * 3600000 : 0);
  if (hit && now < until) {
    return { ok: false, reason: `codex usage limit hit ${st.limit_hit_at}; paused until ${new Date(until).toISOString()}` };
  }
  const cap = st.learned_limit_pct ? Math.min(s.cap_pct, (st.learned_limit_pct * s.cap_pct) / 100) : s.cap_pct;
  const capShown = Math.round(cap * 10) / 10;
  const snap = snapshot === undefined ? latestSnapshot({ dir: sessionsDir(env), now, days: s.window_days }) : snapshot;
  const top = snap ? usedPercent(snap.limits, now) : null;
  if (!top) return { ok: true, cap_pct: capShown, reason: 'codex on: no live rate-limit snapshot in recent Codex sessions' };
  const ok = top.pct < cap;
  return { ok, used_pct: top.pct, window: top.window, window_minutes: top.window_minutes, cap_pct: capShown,
    reason: `codex ${top.window} window ${top.pct}% ${ok ? '<' : '>='} cap ${capShown}%${st.learned_limit_pct ? ' (learned)' : ''}` };
}

const USAGE = `usage: codex-budget.mjs status
       codex-budget.mjs record <file with the failed run's stderr/output> [...]
status prints JSON {ok, reason, ...}; record exits 0 after storing a usage-limit hit, 1 when the text is not one.`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, ...files] = process.argv.slice(2);
  if (cmd === 'status') {
    console.log(JSON.stringify(budgetStatus(), null, 2));
  } else if (cmd === 'record' && files.length) {
    const text = files.filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n');
    if (!isLimitError(text)) {
      console.error('codex-budget: not a usage-limit error; nothing recorded');
      process.exit(1);
    }
    const st = recordLimit({ snapshot: latestSnapshot({ days: settings(loadTable()).window_days }) });
    console.log(`codex-budget: usage limit recorded at ${st.limit_hit_at}${st.learned_limit_pct ? `, learned ceiling ${st.learned_limit_pct}%` : ''}; route again`);
  } else {
    console.log(USAGE);
    process.exit(cmd === '--help' || cmd === '-h' ? 0 : 2);
  }
}
