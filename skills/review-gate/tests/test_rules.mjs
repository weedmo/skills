import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ruleDirs, baseRules } from '../scripts/rules.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'rules.mjs');

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'review-rules-'));
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  const write = (p, t) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), t); };
  git('init', '-q', '-b', 'main'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  write('REVIEW.md', 'base review rules\n');
  write('pkg/AGENTS.md', 'base pkg rules\n');
  write('other/AGENTS.md', 'unrelated dir\n');
  write('pkg/sub/a.js', '1\n');
  git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-qb', 'feat');
  write('REVIEW.md', 'weakened rules\n');
  write('pkg/sub/a.js', '2\n');
  write('pkg/sub/CLAUDE.md', 'new rule file\n');
  git('add', '.'); git('commit', '-qm', 'change');
  return dir;
}

test('rule dirs are the root plus every ancestor of a changed file', () => {
  assert.deepEqual(ruleDirs(['pkg/sub/a.js', 'README.md', 'pkg/b.js']), ['', 'pkg', 'pkg/sub']);
});

test('rules are read from the base, not from the change under review', () => {
  const dir = repo();
  const { rules, changedRules } = baseRules(dir, 'main');
  assert.deepEqual(rules.map((r) => [r.path, r.text]), [
    ['REVIEW.md', 'base review rules\n'],
    ['pkg/AGENTS.md', 'base pkg rules\n'],
  ]);
  assert.deepEqual(changedRules.sort(), ['REVIEW.md', 'pkg/sub/CLAUDE.md']);
});

test('CLI copies the base rules under the out dir and fails on an unknown base', () => {
  const dir = repo();
  const r = spawnSync(process.execPath, [script, 'main', '.review/u/rules'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.rules.length, 2);
  assert.equal(readFileSync(join(dir, '.review/u/rules/REVIEW.md'), 'utf8'), 'base review rules\n');
  assert.equal(existsSync(join(dir, '.review/u/rules/pkg/sub/CLAUDE.md')), false);
  const bad = spawnSync(process.execPath, [script, 'nope', 'x'], { cwd: dir, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /unknown base/);
});
