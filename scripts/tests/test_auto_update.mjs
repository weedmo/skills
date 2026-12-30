import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOOK = path.resolve('hooks/auto-update.sh');

// Runs the hook with a throwaway HOME and stub CLIs; returns the codex calls it made.
function run(t, {installed, released, upgradeExit = 0, plugin = '[plugins."weed-harness@weed-plugins"]', local, codexDir = '.codex'}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-update-'));
  t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  const bin = path.join(home, 'bin');
  const log = path.join(home, 'codex.log');
  const snapshot = path.join(home, codexDir, '.tmp/marketplaces/weed-plugins/.codex-plugin');
  const cache = path.join(home, codexDir, 'plugins/cache/weed-plugins/weed-harness', installed);
  for (const dir of [bin, snapshot, cache]) fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(snapshot, 'plugin.json'), JSON.stringify({version: installed}));
  fs.writeFileSync(path.join(home, codexDir, 'config.toml'),
    `[marketplaces.weed-plugins]\nsource_type = "${local ? 'local' : 'git'}"\nsource = "${local ?? 'https://example.com/x.git'}"\n` +
    `${plugin}\n`);
  for (const name of ['claude', 'npm', 'npx', 'graft']) fs.writeFileSync(path.join(bin, name), '#!/bin/sh\nexit 0\n', {mode: 0o755});
  fs.writeFileSync(path.join(bin, 'codex'), `#!/bin/sh
echo "$*" >> "${log}"
case "$*" in *upgrade*)
  [ ${upgradeExit} = 0 ] && echo '{"version":"${released}"}' > "${snapshot}/plugin.json"
  exit ${upgradeExit};;
esac
`, {mode: 0o755});
  const env = {HOME: home, PATH: `${bin}:${process.env.PATH}`};
  if (codexDir !== '.codex') env.CODEX_HOME = path.join(home, codexDir);
  const result = spawnSync('bash', [HOOK], {cwd: home, env, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  return {calls: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [], out: result.stdout};
}
const UPGRADE = 'plugin marketplace upgrade weed-plugins';
const ADD = 'plugin add weed-harness@weed-plugins';

test('a Codex git marketplace is upgraded and a new version reinstalled', t => {
  const {calls, out} = run(t, {installed: '1.0.0', released: '1.0.1'});
  assert.deepEqual(calls, [UPGRADE, ADD]);
  assert.match(out, /Codex weed-harness updated/);
});
test('the same version is not reinstalled', t => {
  assert.deepEqual(run(t, {installed: '1.0.0', released: '1.0.0'}).calls, [UPGRADE]);
});
test('a plugin the user did not install stays uninstalled', t => {
  for (const plugin of ['', '# [plugins."weed-harness@weed-plugins"]'])
    assert.deepEqual(run(t, {installed: '1.0.0', released: '1.0.1', plugin}).calls, [UPGRADE]);
});
test('a failed upgrade prints one line and does not reinstall', t => {
  const {calls, out} = run(t, {installed: '1.0.0', released: '1.0.1', upgradeExit: 1});
  assert.deepEqual(calls, [UPGRADE]);
  assert.match(out, /✗ codex plugin marketplace upgrade/);
});
test('a local Codex marketplace clone is fast-forwarded and reinstalled', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-update-local-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const origin = path.join(root, 'origin');
  const clone = path.join(root, 'my clone');
  git('init', '-q', '-b', 'main', origin);
  git('-C', origin, 'commit', '-q', '--allow-empty', '-m', 'one');
  git('clone', '-q', origin, clone);
  git('-C', origin, 'commit', '-q', '--allow-empty', '-m', 'two');
  const {calls} = run(t, {installed: '1.0.0', released: '1.0.1', local: clone});
  assert.deepEqual(calls, [ADD]);
  assert.equal(git('-C', clone, 'rev-parse', 'HEAD'), git('-C', origin, 'rev-parse', 'HEAD'));
});
test('a single-quoted plugin table counts as installed', t => {
  assert.deepEqual(run(t, {installed: '1.0.0', released: '1.0.1', plugin: "[plugins.'weed-harness@weed-plugins']"}).calls, [UPGRADE, ADD]);
});
test('CODEX_HOME selects the installation that is checked', t => {
  assert.deepEqual(run(t, {installed: '1.0.0', released: '1.0.1', codexDir: 'other'}).calls, [UPGRADE, ADD]);
});

test('the graft build leaves the working tree clean', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-update-graft-'));
  t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  const bin = path.join(home, 'bin'), repo = path.join(home, 'repo');
  for (const dir of [bin, repo]) fs.mkdirSync(dir);
  for (const name of ['claude', 'npm', 'npx', 'codex']) fs.writeFileSync(path.join(bin, name), '#!/bin/sh\nexit 0\n', {mode: 0o755});
  // Like graft: writes both files unless told not to.
  fs.writeFileSync(path.join(bin, 'graft'), `#!/bin/sh
[ "$1" = build ] || exit 0
mkdir graft; echo x > graft/card.md
[ -n "$GRAFT_NO_GITIGNORE" ] || echo /graft/ >> .gitignore
[ -n "$GRAFT_NO_IGNORE" ] || echo '!graft/' >> .ignore
touch "${home}/built"
`, {mode: 0o755});
  const env = {HOME: home, PATH: `${bin}:${process.env.PATH}`};
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {cwd: repo, env, encoding: 'utf8'}).stdout;
  const start = () => {
    fs.rmSync(path.join(home, 'built'), {force: true});
    fs.rmSync(path.join(repo, 'graft'), {recursive: true, force: true});
    spawnSync('bash', [HOOK], {cwd: repo, env});
    for (let i = 0; i < 100 && !fs.existsSync(path.join(home, 'built')); i++) spawnSync('sleep', ['0.05']);
    assert.ok(fs.existsSync(path.join(home, 'built')), 'graft build ran');
  };
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  start();
  assert.equal(git('status', '--short'), '');
  start();
  const exclude = fs.readFileSync(path.join(repo, '.git/info/exclude'), 'utf8').split('\n');
  assert.equal(exclude.filter(l => l === '/graft/').length, 1);
  // A repository's own ignore files stay as they are, the old `graft/` line included.
  fs.writeFileSync(path.join(repo, '.ignore'), 'dist/\n');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'graft/\n');
  git('add', '.');
  git('commit', '-q', '-m', 'own ignore files');
  start();
  assert.equal(git('status', '--short'), '');
  // graft/ cannot be ignored: one line, no build.
  fs.rmSync(path.join(home, 'built'));
  fs.rmSync(path.join(repo, 'graft'), {recursive: true});
  fs.writeFileSync(path.join(repo, '.gitignore'), '!/graft/\n');
  const refused = spawnSync('bash', [HOOK], {cwd: repo, env, encoding: 'utf8'});
  assert.equal(refused.status, 0);
  assert.match(refused.stdout, /✗ graft index/);
  assert.ok(!fs.existsSync(path.join(repo, 'graft')));
});
