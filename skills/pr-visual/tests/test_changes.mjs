import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build, validate, showStep } from '../scripts/changes.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'changes.mjs');

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'pr-changes-'));
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  writeFileSync(join(dir, 'app.js'), 'const a = 1;\nconst count = 3;\nrender(count);\n');
  git('add', '.'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  writeFileSync(join(dir, 'app.js'), 'const a = 1;\nconst count = load();\nrender(count);\n');
  writeFileSync(join(dir, 'load.js'), 'export const load = () => fetch("/api/orders");\n');
  git('add', '.'); git('commit', '-qm', 'change');
  const out = join(dir, '.pr-visual', 'u');
  mkdirSync(out, { recursive: true });
  return { dir, base, out };
}

const doc = {
  title: '주문 수를 API에서 읽기',
  summary: '고정값 3 대신 /api/orders 결과를 쓴다.',
  points: [
    { title: '주문 수 집계', before: '항상 3건으로 표시했다.', after: '실제 주문 수를 표시한다.', impact: '새 주문이 집계에 반영된다.', why: '실제 주문 수 표시' },
    { title: '조회 함수 추가', file: 'load.js', to_be: { start: 1, end: 1 }, what: '주문 현황을 조회한다.' },
  ],
  diagrams: { as_is: 'flowchart LR\n A["page"] --> B["3 <fixed>"]', to_be: 'flowchart LR\n A["page"] --> C["load()"]' },
};

test('page explains prior and new behavior and renders legacy points as prose', () => {
  const { dir, base, out } = repo();
  try {
    writeFileSync(join(out, 'changes.json'), JSON.stringify(doc));
    const res = build({ outDir: out, base, root: dir });
    assert.equal(res.points, 2);
    assert.equal(res.videos, 'none');
    assert.equal(res.fits_artifact, true);
    const html = readFileSync(res.file, 'utf8');
    for (const value of [doc.points[0].before, doc.points[0].after, doc.points[0].impact, doc.points[1].what]) assert.ok(html.includes(value));
    assert.doesNotMatch(html, /const count|load\.js|codegrid|바뀐 줄/);
    assert.match(html, /3 &lt;fixed&gt;/, 'diagram source is escaped');
    assert.doesNotMatch(html, /<video/, 'no videos without record.mjs output');
    assert.doesNotMatch(html, /작업 트리/, 'a clean tree is labelled by its commit');
    writeFileSync(join(dir, 'app.js'), 'const a = 1;\nconst count = load();\nrender(count, 1);\n');
    assert.match(readFileSync(build({ outDir: out, base, root: dir }).file, 'utf8'), /\+ 작업 트리/, 'uncommitted To-Be is labelled');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('record.mjs videos are inlined into the same page', () => {
  const { dir, base, out } = repo();
  try {
    writeFileSync(join(out, 'changes.json'), JSON.stringify(doc));
    mkdirSync(join(out, 'as-is', 's1'), { recursive: true }); mkdirSync(join(out, 'to-be', 's1'), { recursive: true });
    writeFileSync(join(out, 'as-is', 's1', 'a.webm'), 'AAAA'); writeFileSync(join(out, 'to-be', 's1', 'b.webm'), 'BBBB');
    writeFileSync(join(out, 'summary.json'), JSON.stringify({ scenarios: [{ id: 's1', acceptance: 'AC-1', as_is_exit: 1, to_be_exit: 0,
      as_is_videos: ['as-is/s1/a.webm'], to_be_videos: ['to-be/s1/b.webm'] }] }));
    const res = build({ outDir: out, base, root: dir });
    assert.equal(res.videos, 'inlined');
    const html = readFileSync(res.file, 'utf8');
    assert.match(html, /data:video\/webm;base64,QUFBQQ==/);
    assert.doesNotMatch(html, /src="(as-is|to-be)\//, 'no file references left');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('statecharts render beside each other with the rule table', () => {
  const { dir, base, out } = repo();
  try {
    const states = { as_is: 'stateDiagram-v2\n  [*] --> Paying\n  Paying --> Paid: you pay twice', to_be: 'stateDiagram-v2\n  [*] --> Paying\n  Paying --> Paid: you pay',
      rules: [{ rule: '한 주문은 한 번만 결제된다', as_is: '깨짐: 결제 중 재시도 → 이중 결제', to_be: '지킴' }] };
    writeFileSync(join(out, 'changes.json'), JSON.stringify({ ...doc, diagrams: undefined, states }));
    const html = readFileSync(build({ outDir: out, base, root: dir }).file, 'utf8');
    assert.match(html, /<h2>상태 전이<\/h2>/);
    assert.doesNotMatch(html, /<h2>흐름<\/h2>/, 'no flow section without flow diagrams');
    assert.equal(html.match(/mermaid\.esm/g).length, 1, 'mermaid loads once');
    assert.ok(html.includes('you pay twice') && html.includes('이중 결제'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('statecharts need both sides as stateDiagram text and complete rules', () => {
  assert.match(validate({ ...doc, states: { as_is: 'stateDiagram-v2', to_be: 'flowchart LR' } }).join(), /states\.to_be/);
  assert.match(validate({ ...doc, states: { as_is: 'stateDiagram-v2', to_be: 'stateDiagram-v2', rules: [{ rule: 'r' }] } }).join(), /states\.rules/);
  assert.deepEqual(validate({ ...doc, states: { as_is: 'stateDiagram-v2', to_be: 'stateDiagram-v2' } }), []);
  assert.deepEqual(validate({ ...doc, states: { as_is: '---\ntitle: 결제\n---\nstateDiagram-v2', to_be: 'stateDiagram-v2' } }), [], 'pstack front matter is accepted');
});

test('policy descriptions require both sides, ordinary changes need prose', () => {
  assert.match(validate({ title: 't', points: [{title: 'p', before: 'old'}] }).join(), /before and after/);
  assert.match(validate({ title: 't', points: [{title: 'p'}] }).join(), /change description/);
});

test('shown as an artifact on Claude, through deliver.py on Codex, locally otherwise', () => {
  const res = { file: '/x/changes.html', kb: 40, fits_artifact: true };
  assert.equal(showStep(res, 'claude').via, 'claude');
  assert.equal(showStep(res, 'codex').via, 'codex');
  assert.equal(showStep({ ...res, kb: 20000, fits_artifact: false }, 'claude').via, 'local');
});

test('CLI writes the page and prints where to show it', () => {
  const { dir, base, out } = repo();
  try {
    writeFileSync(join(out, 'changes.json'), JSON.stringify(doc));
    const r = spawnSync(process.execPath, [script, out, '--base', base, '--host', 'claude'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout.trim().split('\n').pop()).pr_visual.via, 'claude');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
