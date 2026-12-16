import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));

test('Codex marketplace cannot discover Claude hook modules', () => {
  const listing = json('.agents/plugins/marketplace.json').plugins.find(p => p.name === 'weed-harness');
  const root = listing.source.path;
  const manifest = json(path.join(root, '.codex-plugin/plugin.json'));
  const config = path.join(root, 'hooks/hooks.json');
  assert.equal(fs.existsSync(config), false,
    config + ' is auto-loaded by Codex. Register modules only in .claude-plugin/plugin.json');
  assert.equal(manifest.hooks, undefined, 'Keep Claude hooks out of .codex-plugin/plugin.json');
});

test('Claude explicitly loads the board and guard module', () => {
  const manifest = json('.claude-plugin/plugin.json');
  const config = manifest.hooks;
  assert.ok(config?.startsWith('./adapters/claude/'), 'Load Claude hooks from adapters/claude/');
  const {modules} = json(config);
  assert.deepEqual(modules, ['./register.tsx']);
  assert.ok(fs.existsSync(path.join(path.dirname(config), modules[0])));
});
