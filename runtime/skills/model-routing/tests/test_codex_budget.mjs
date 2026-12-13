import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { latestSnapshot, usedPercent, budgetStatus, recordLimit, isLimitError } from '../scripts/codex-budget.mjs';
import { route, loadTable } from '../scripts/gate-route.mjs';

const table = loadTable();
const now = Date.parse('2026-12-06T06:00:00Z');
const sec = (ms) => Math.floor(ms / 1000);
const tc = (at, primary, secondary) => JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'event_msg',
  payload: { type: 'token_count', info: null, rate_limits: { primary, secondary } } });

function sessions(lines, ageMs = 0) {
  const dir = mkdtempSync(join(tmpdir(), 'codex-sessions-'));
  const day = join(dir, '2026', '12', '06');
  mkdirSync(day, { recursive: true });
  const f = join(day, 'rollout-2026-12-06T05-00-00-abc.jsonl');
  writeFileSync(f, ['{"type":"session_meta","payload":{}}', ...lines].join('\n') + '\n');
  const t = (now - ageMs) / 1000;
  utimesSync(f, t, t);
  return dir;
}

test('the newest token_count snapshot wins and reset windows are ignored', () => {
  const dir = sessions([
    tc(now - 600000, { used_percent: 40, window_minutes: 300, resets_at: sec(now + 3600000) }, { used_percent: 70, window_minutes: 10080, resets_at: sec(now + 86400000) }),
    tc(now - 60000, { used_percent: 95, window_minutes: 300, resets_at: sec(now - 1000) }, { used_percent: 72, window_minutes: 10080, resets_at: sec(now + 86400000) }),
  ]);
  const snap = latestSnapshot({ dir, now });
  assert.deepEqual(usedPercent(snap.limits, now), { pct: 72, window: 'secondary', window_minutes: 10080, resets_at: sec(now + 86400000) });
});

test('rollouts older than the window are not read', () => {
  const dir = sessions([tc(now, { used_percent: 99, resets_at: sec(now + 1000) })], 8 * 86400000);
  assert.equal(latestSnapshot({ dir, now, days: 7 }), null);
});

test('status is off at the cap and on below it; no snapshot leaves Codex on', () => {
  const snap = (pct) => ({ at: now, limits: { secondary: { used_percent: pct, resets_at: sec(now + 3600000) } } });
  assert.equal(budgetStatus({ table, snapshot: snap(89.9), state: {}, now }).ok, true);
  const off = budgetStatus({ table, snapshot: snap(90), state: {}, now });
  assert.equal(off.ok, false);
  assert.match(off.reason, /90% >= cap 90%/);
  assert.equal(budgetStatus({ table, snapshot: null, state: {}, now }).ok, true);
});

test('a usage-limit error pauses Codex until the window resets and teaches the ceiling', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'codex-state-')), 'state.json');
  const snapshot = { at: now, limits: { secondary: { used_percent: 80, resets_at: sec(now + 7200000) } } };
  const st = recordLimit({ snapshot, now, path });
  assert.equal(st.learned_limit_pct, 80);
  assert.equal(st.limit_until, new Date(sec(now + 7200000) * 1000).toISOString());
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(budgetStatus({ table, snapshot, state: saved, now: now + 60000 }).ok, false);
  // After the reset the cap is 90% of the learned 80% ceiling.
  const later = now + 7200000 + 1000;
  const snap = (pct) => ({ at: later, limits: { secondary: { used_percent: pct, resets_at: sec(later + 3600000) } } });
  assert.equal(budgetStatus({ table, snapshot: snap(71), state: saved, now: later }).ok, true);
  assert.equal(budgetStatus({ table, snapshot: snap(72), state: saved, now: later }).ok, false);
});

test('usage-limit wording is recognised, other failures are not', () => {
  assert.ok(isLimitError("You've hit your usage limit. Upgrade to Pro"));
  assert.ok(!isLimitError('stream disconnected before completion'));
});

test('gate-route: Codex near cap gives a same-family fresh-context reviewer', () => {
  const codex = { ok: false, reason: 'codex secondary window 93% >= cap 90%' };
  const r = route({ role: 'review', writer: 'claude', available: ['claude', 'codex'], codex }, table);
  assert.deepEqual(r.reviewers.map((x) => x.family), ['claude']);
  assert.equal(r.cross_model, false);
  assert.match(r.reasons.join(' '), /codex skipped: codex secondary window 93%/);
  const qa = route({ role: 'qa-author', writer: 'claude', available: ['claude', 'codex'], codex }, table);
  assert.deepEqual(qa.reviewers.map((x) => x.family), ['claude']);
  // Codex-written code keeps its Claude reviewer; a Codex-only machine keeps Codex and says so.
  assert.deepEqual(route({ role: 'review', writer: 'codex', available: ['claude', 'codex'], codex }, table).reviewers.map((x) => x.family), ['claude']);
  const only = route({ role: 'review', writer: 'claude', available: ['codex'], codex }, table);
  assert.deepEqual(only.reviewers.map((x) => x.family), ['codex']);
  assert.match(only.reasons.join(' '), /only reviewer CLI/);
});
