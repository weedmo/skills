import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {applyEdits, callers, check, droppedRefs} from '../pstack.mjs';

test('the kept tree resolves and covers every caller', () => assert.deepEqual(check(), []));

test('an edit that no longer matches upstream fails', () => {
  assert.equal(applyEdits('f', 'a b c', [['b', '$&']]), 'a $& c');
  assert.throws(() => applyEdits('f', 'a c', [['b', '']]), /found 0/);
  assert.throws(() => applyEdits('f', 'b b', [['b', '']]), /found 2/);
});

test('mentions of dropped skills are found, plain words and file paths are not', () => {
  const dropped = ['how', 'arena', 'reflect', 'poteto-mode'];
  for (const text of ['run **arena**', 'use `how`', 'run `/how` on it', 'pstack:arena', 'the poteto-mode skill', 'see ../arena/SKILL.md'])
    assert.equal(droppedRefs(text, dropped).length, 1, text);
  for (const text of ['how it works', 'reflect on it', '../poteto-mode/references/x.md', 'skills/reflect/scripts/x.mjs'])
    assert.deepEqual(droppedRefs(text, dropped), [], text);
});

test('callers reads both ways a procedure names a pstack skill', () => {
  assert.deepEqual(callers('pstack `correct`, /pstack:why and $pstack:recall; $pstack:<name>'), ['correct', 'why', 'recall']);
});

// Runs the hook against a marketplace clone that ships pstack 2.0.0; stubs keep the CLIs' state files.
function hook(t, {claudeHas, scope = 'user', claudeOld, claudeOff, codexOld, codexOff, codexCacheOnly, failInstall}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-hook-'));
  t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  const put = (file, text, mode) => {
    const p = path.join(home, file);
    fs.mkdirSync(path.dirname(p), {recursive: true});
    fs.writeFileSync(p, text, {mode});
    return p;
  };
  const log = path.join(home, 'calls.log');
  const plugins = '.claude/plugins';
  for (const mkt of [`${plugins}/marketplaces/weed-plugins`, '.codex/.tmp/marketplaces/weed-plugins'])
    for (const host of ['.claude-plugin', '.codex-plugin']) {
      put(`${mkt}/plugins/pstack/${host}/plugin.json`, '{"version":"2.0.0"}');
      put(`${mkt}/${host}/plugin.json`, '{"version":"2.0.0"}');
    }
  put('.codex/plugins/cache/weed-plugins/weed-harness/2.0.0/x', '');
  if (codexCacheOnly) put('.codex/plugins/cache/weed-plugins/pstack/2.0.0/x', '');
  if (claudeOff) put('.claude/settings.json', JSON.stringify({enabledPlugins: {[claudeOff]: false}}));
  // A Python older than 3.11 has no tomllib.
  put('py/tomllib.py', 'raise ImportError("tomllib")\n');
  const row = v => JSON.stringify({plugins: v ? {'pstack@weed-plugins': [{scope: v === '2.0.0' ? 'user' : scope, version: v}]} : {}});
  const installed = put(`${plugins}/installed_plugins.json`, row(claudeHas));
  const known = put(`${plugins}/known_marketplaces.json`, claudeOld ? '{"pstack-claude":{}}' : '{}');
  const config = put('.codex/config.toml', '[marketplaces.weed-plugins]\nsource_type = "git"\nsource = "x"\n' +
    '[plugins."weed-harness@weed-plugins"]\nenabled = true\n' +
    '[hooks.state."pstack@pstack-claude:hooks/codex-hooks.json:session_start:0:0"]\ntrusted_hash = "x"\n' +
    (codexOld ? '[marketplaces.pstack-claude]\nsource_type = "git"\n[plugins."pstack@pstack-claude"]\nenabled = true\n' : '') +
    (codexOff ? `[plugins."${codexOff}"]\nenabled = false\n` : ''));
  const fail = failInstall ? 'exit 1' : ':';
  put('bin/claude', `#!/bin/sh
echo "claude $*" >> "${log}"
case "$*" in
  "plugin install"*|"plugin update"*) ${fail}; echo '${row('2.0.0')}' > "${installed}";;
  *"marketplace remove"*) echo '{}' > "${known}";;
esac
`, 0o755);
  put('bin/codex', `#!/bin/sh
echo "codex $*" >> "${log}"
case "$*" in
  "plugin add pstack"*) ${fail}; mkdir -p "${home}/.codex/plugins/cache/weed-plugins/pstack/2.0.0"; printf '[plugins."pstack@weed-plugins"]\\nenabled = true\\n' >> "${config}";;
  "plugin remove"*) sed -i.bak '/^\\[plugins."pstack@pstack-claude"\\]/d' "${config}";;
  *"marketplace remove"*) sed -i.bak '/^\\[marketplaces.pstack-claude\\]/d' "${config}";;
esac
`, 0o755);
  for (const name of ['npm', 'graft']) put(`bin/${name}`, '#!/bin/sh\n', 0o755);
  return () => {
    fs.rmSync(log, {force: true});
    const env = {HOME: home, PATH: `${home}/bin:${process.env.PATH}`, PYTHONPATH: `${home}/py`};
    const r = spawnSync('bash', [path.resolve('hooks/auto-update.sh')], {cwd: home, env, encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [];
    return {calls: calls.filter(c => c.includes('pstack')), out: r.stdout};
  };
}

test('the full pstack is replaced once, new one first', t => {
  const run = hook(t, {claudeOld: true, codexOld: true});
  assert.deepEqual(run().calls, [
    'claude plugin install --scope user pstack@weed-plugins',
    'claude plugin marketplace remove pstack-claude',
    'codex plugin add pstack@weed-plugins',
    'codex plugin remove pstack@pstack-claude',
    'codex plugin marketplace remove pstack-claude',
  ]);
  assert.deepEqual(run().calls, []);
});
test('a failed install keeps the full pstack', t => {
  const {calls, out} = hook(t, {claudeOld: true, codexOld: true, failInstall: true})();
  assert.deepEqual(calls, ['claude plugin install --scope user pstack@weed-plugins', 'codex plugin add pstack@weed-plugins']);
  assert.match(out, /✗ claude plugin install pstack/);
  assert.match(out, /✗ codex plugin add pstack/);
});
test('an older release is updated', t => {
  const {calls} = hook(t, {claudeHas: '1.0.0'})();
  assert.deepEqual(calls, ['claude plugin update --scope user pstack@weed-plugins', 'codex plugin add pstack@weed-plugins']);
});
test('a project-scope install does not stand in for the user one', t => {
  const {calls} = hook(t, {claudeHas: '1.9.0', scope: 'project', claudeOld: true})();
  assert.deepEqual(calls.slice(0, 2), ['claude plugin install --scope user pstack@weed-plugins', 'claude plugin marketplace remove pstack-claude']);
});
test('a disabled pstack is left alone', t => {
  for (const id of ['pstack@weed-plugins', 'pstack@pstack-claude'])
    assert.deepEqual(hook(t, {claudeOld: true, claudeOff: id, codexOff: id})().calls, [], id);
});
test('a Codex cache without a config entry is not an install', t => {
  const {calls} = hook(t, {claudeHas: '2.0.0', codexCacheOnly: true})();
  assert.deepEqual(calls, ['codex plugin add pstack@weed-plugins']);
});
