import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseAgent, implLine } from '../scripts/agent-line.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'agent-line.mjs');

test('parseAgent reads cli, model and effort and accepts only claude and codex', () => {
  assert.deepEqual(parseAgent('codex:gpt-6.2-sol@high'), { cli: 'codex', model: 'gpt-6.2-sol', effort: 'high' });
  assert.deepEqual(parseAgent('claude:opus'), { cli: 'claude', model: 'opus', effort: null });
  for (const bad of ['gpt-6.2-sol', 'session', 'grok:m', 'gemini:m', undefined]) assert.throws(() => parseAgent(bad), /implementer must be/);
});

test('the implementer line can edit, carries effort on each CLI flag and quotes paths', () => {
  const claude = implLine({ agent: 'claude:opus@high', prompt: 'p', out: 'o' }).command;
  assert.match(claude, /--permission-mode acceptEdits/);
  assert.match(claude, /--effort 'high'/);
  const codex = implLine({ agent: 'codex:m@low', prompt: "it's.txt", out: 'o.log' }).command;
  assert.match(codex, /-s workspace-write/);
  assert.match(codex, /-c model_reasoning_effort='low'/);
  assert.match(codex, /< 'it'\\''s\.txt' 2> 'o\.log\.err'$/);
});

test('the CLI prints the line and exits 2 on a bad implementer', () => {
  const ok = spawnSync(process.execPath, [script, '--impl', 'codex:m', '--prompt', 'p', '--out', 'o'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).cli, 'codex');
  const bad = spawnSync(process.execPath, [script, '--impl', 'grok:m', '--prompt', 'p', '--out', 'o'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /implementer must be/);
});
