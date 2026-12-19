import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextVersion } from '../next-version.mjs';

const base = { tag: 'v3.4.5', current: '3.4.5', skillsBefore: ['a', 'b'], skillsNow: ['a', 'b'] };

test('patch for any change, minor for a new skill, major only when asked', () => {
  assert.equal(nextVersion({ ...base, messages: ['refactor: shrink pair-loop'] }), '3.4.6');
  assert.equal(nextVersion({ ...base, messages: ['fix: x', 'feat: import grilling'], skillsNow: ['a', 'b', 'grilling'] }), '3.5.0');
  assert.equal(nextVersion({ ...base, messages: ['feat: rethink loops [major]'], skillsNow: ['a', 'b', 'c'] }), '4.0.0');
  assert.equal(nextVersion({ ...base, messages: ['feat!: rename a skill'], skillsNow: ['a'] }), '3.4.6');
});

test('a hand-raised version is released as is; nothing new releases nothing', () => {
  assert.equal(nextVersion({ ...base, current: '4.0.0', messages: ['x'] }), '4.0.0');
  assert.equal(nextVersion({ ...base, messages: [] }), null);
  assert.equal(nextVersion({ ...base, tag: '', current: '1.0.0', messages: [] }), '1.0.0');
  assert.throws(() => nextVersion({ ...base, current: '3.4.4', messages: ['x'] }), /behind the last tag/);
});

test('the CLI reads tags, commit messages and runtime/skills from git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'next-version-'));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' });
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const cli = () => execFileSync(process.execPath, [fileURLToPath(new URL('../next-version.mjs', import.meta.url))], { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  write('package.json', '{"version":"1.0.0"}');
  write('runtime/skills/a/SKILL.md', 'a');
  git('add', '-A'); git('commit', '-qm', 'init'); git('tag', 'v1.0.0');
  assert.equal(cli(), '');
  write('runtime/skills/a/SKILL.md', 'a2'); git('commit', '-qam', 'refactor: a');
  assert.equal(cli(), '1.0.1');
  write('runtime/skills/b/SKILL.md', 'b'); git('add', '-A'); git('commit', '-qm', 'feat: add b');
  assert.equal(cli(), '1.1.0');
  git('commit', '-q', '--allow-empty', '-m', 'feat: new loops', '-m', '[major]');
  assert.equal(cli(), '2.0.0');
  fs.rmSync(dir, { recursive: true, force: true });
});
