import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseAgent, checkPair, line, extractFindings, CLIS } from '../scripts/agent-line.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'agent-line.mjs');
const finding = { id: '', file: 'src/a.ts', line: 3, axis: 'correctness', severity: 'major', claim: 'off by one', evidence: 'i <= n' };

test('parseAgent reads cli, model and effort, keeping a provider/model path whole', () => {
  assert.deepEqual(parseAgent('codex:gpt-6.2-sol@high'), { cli: 'codex', model: 'gpt-6.2-sol', effort: 'high' });
  assert.deepEqual(parseAgent('opencode:google/gemini-3-pro'), { cli: 'opencode', model: 'google/gemini-3-pro', effort: null });
  assert.deepEqual(parseAgent('session'), { cli: 'session', model: null, effort: null });
  assert.throws(() => parseAgent('gpt-6.2-sol'), /agent must be/);
  assert.throws(() => parseAgent('cursor:x'), /agent must be/);
  assert.throws(() => parseAgent('gemini:gemini-3-pro@high'), /no effort/);
});

test('checkPair refuses one model in both roles and a pair with no named model', () => {
  assert.throws(() => checkPair('claude:opus', 'claude:opus@high'), /same model/);
  assert.throws(() => checkPair('session', 'session'), /at least one role/);
  assert.equal(checkPair('claude:opus', 'claude:sonnet').review.model, 'sonnet');
  assert.equal(checkPair('session', 'gemini:gemini-3-pro').impl.cli, 'session');
});

test('every CLI gets an editing implementer line and a read-only reviewer line', () => {
  const readOnly = { claude: /--allowedTools "Read,Grep,Glob,Bash\(git diff/, codex: /-s read-only/, grok: /--permission-mode plan/, opencode: /--agent plan/, gemini: /--approval-mode plan/ };
  const edits = { claude: /acceptEdits/, codex: /-s workspace-write/, grok: /acceptEdits/, opencode: /^opencode run -m 'm' "\$\(cat 'p.txt'\)"/, gemini: /auto_edit/ };
  for (const cli of CLIS) {
    const review = line({ role: 'review', agent: `${cli}:m`, prompt: 'p.txt', out: 'o.raw', schema: 's.json' }).command;
    const impl = line({ role: 'impl', agent: `${cli}:m`, prompt: 'p.txt', out: 'o.log' }).command;
    assert.match(review, readOnly[cli], cli);
    assert.match(impl, edits[cli], cli);
    assert.doesNotMatch(impl, readOnly[cli], cli);
    assert.match(review, /'o\.raw'/);
    assert.match(impl, /2> 'o\.log\.err'$/);
  }
});

test('effort lands on each CLI\'s own flag and paths are shell-quoted', () => {
  assert.match(line({ role: 'impl', agent: 'claude:opus@high', prompt: 'p', out: 'o' }).command, /--effort 'high'/);
  assert.match(line({ role: 'impl', agent: 'codex:m@low', prompt: 'p', out: 'o' }).command, /-c model_reasoning_effort='low'/);
  assert.match(line({ role: 'impl', agent: 'grok:m@high', prompt: 'p', out: 'o' }).command, /--reasoning-effort 'high'/);
  assert.match(line({ role: 'impl', agent: 'opencode:a/b@max', prompt: 'p', out: 'o' }).command, /--variant 'max'/);
  assert.match(line({ role: 'impl', agent: 'codex:m', prompt: "it's.txt", out: 'o' }).command, /< 'it'\\''s\.txt'/);
  assert.throws(() => line({ role: 'review', agent: 'codex:m', prompt: 'p', out: 'o' }), /needs --schema/);
  assert.throws(() => line({ role: 'impl', agent: 'session', prompt: 'p', out: 'o' }), /no line to launch/);
});

test('extractFindings finds the answer in each envelope a CLI prints', () => {
  const answer = { findings: [finding] };
  const envelopes = [
    JSON.stringify(answer),
    JSON.stringify({ type: 'result', structured_output: answer }),
    JSON.stringify({ text: JSON.stringify(answer), turns: 4 }),
    JSON.stringify({ response: 'Here it is:\n```json\n' + JSON.stringify(answer, null, 2) + '\n```' }),
    'I read {two} files.\n\n' + JSON.stringify(answer) + '\nDone.',
  ];
  for (const raw of envelopes) assert.deepEqual(extractFindings(raw), [finding]);
  assert.deepEqual(extractFindings('{"findings": []}'), []);
  assert.equal(extractFindings(JSON.stringify({ findings: [{ ...finding, axis: 'size' }] }))[0].axis, 'size');
  assert.throws(() => extractFindings('looks good to me'), /no \{"findings"/);
  assert.throws(() => extractFindings('{"findings":[{"file":"a","axis":"vibes","severity":"major","claim":"x","evidence":"y"}]}'), /invalid finding/);
});

test('wrap writes the round input that rounds.mjs merge reads', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pair-loop-'));
  writeFileSync(join(dir, 'r.raw'), JSON.stringify({ response: JSON.stringify({ findings: [finding] }) }));
  const r = spawnSync(process.execPath, [script, 'wrap', '--agent', 'gemini:gemini-3-pro', join(dir, 'r.raw'), join(dir, 'r.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'r.json'), 'utf8')), { reviewer: { family: 'gemini', model: 'gemini-3-pro', effort: null }, findings: [finding] });
  const bad = spawnSync(process.execPath, [script, 'check', '--impl', 'codex:m', '--review', 'codex:m'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /same model/);
});
