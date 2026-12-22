import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = file => fs.readFileSync(file,'utf8');
const json = file => JSON.parse(read(file));
function checkEntries(dir, host) {
  const expected=['rsi-loop','design','fix-anything','pair-loop','teach-me','zoom-out',host==='claude'?'setup':'pr-babysit'].sort();
  assert.deepEqual(fs.readdirSync(dir).sort(),expected);
  for (const name of expected) {
    const entry=path.join(dir,name);
    const links=[...read(path.join(entry,'SKILL.md')).matchAll(/\]\(([^)]+)\)/g)];
    assert.equal(links.length,2);
    for (const [,link] of links) assert.ok(fs.existsSync(path.resolve(entry,link)),link);
  }
}
for (const host of ['claude','codex']) {
  test(host+' native manifest exposes the entries',()=>{
    const manifest=json('.'+host+'-plugin/plugin.json');
    assert.equal(manifest.name,'weed-harness');
    checkEntries(manifest.skills,host);
  });
}
test('all shipping paths use repository policy',()=>{
  assert.match(read('runtime/guide.md'),/PULL_REQUEST_TEMPLATE/);
  assert.match(read('runtime/skills/fix-anything/SKILL.md'),/repository PR policy/);
  assert.match(read('runtime/skills/rsi-loop/references/run.md'),/repository PR policy/);
});

test('rsi-loop keeps hypothesis ownership in session and delegates verification',()=>{
  const run=read('runtime/skills/rsi-loop/references/run.md');
  assert.match(run,/Never delegate hypothesis generation/);
  assert.match(run,/Dispatch a separate tester/);
  assert.match(run,/Reflect on each result before refilling a slot/);
  assert.match(run,/experiments_done \+ len\(running\) < max_experiments/);
  assert.match(read('agents/rsi-tester.md'),/Never implement a fix/);
  const reference=read('runtime/skills/loop-report/views/rsi-loop/reference.md');
  const state=JSON.parse(reference.split('## state.json (3B)')[1].split('```json')[1].split('```')[0]);
  assert.equal(state.max_experiments,10);
  assert.equal(state.parallel,2);
});
