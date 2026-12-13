#!/usr/bin/env node
// Review rules come from the base, never from the change under review: a diff that
// edits REVIEW.md or AGENTS.md must not rewrite the rules it is judged by.
// For the repo root and every ancestor directory of a changed file, read the rule
// files with `git show <base>:<path>` and copy them under <out>.
// Usage: rules.mjs <base> <out dir>   (prints JSON: {base, rules, changed_rules})
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RULE_FILES = ['REVIEW.md', 'AGENTS.md', 'CLAUDE.md', 'CODING_STANDARDS.md', 'CONTRIBUTING.md'];

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });
  return { ok: r.status === 0, out: r.stdout, err: r.stderr };
};

// Root first, then ancestors from shallow to deep, each once.
export function ruleDirs(changedFiles) {
  const dirs = new Set(['']);
  for (const f of changedFiles) {
    const parts = posix.dirname(f).split('/').filter((p) => p && p !== '.');
    for (let i = 1; i <= parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
  }
  return [...dirs].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.split('/').length - b.split('/').length || a.localeCompare(b)));
}

export function baseRules(cwd, base) {
  const sha = git(cwd, 'rev-parse', '--verify', `${base}^{commit}`);
  if (!sha.ok) throw new Error(`unknown base: ${base}`);
  const baseSha = sha.out.trim();
  const diff = git(cwd, 'diff', '--name-only', `${baseSha}...HEAD`);
  if (!diff.ok) throw new Error(diff.err.trim());
  const changed = diff.out.split('\n').filter(Boolean);
  const rules = [];
  for (const dir of ruleDirs(changed)) {
    for (const name of RULE_FILES) {
      const path = dir ? `${dir}/${name}` : name;
      const shown = git(cwd, 'show', `${baseSha}:${path}`);
      if (shown.ok) rules.push({ path, text: shown.out });
    }
  }
  const changedRules = changed.filter((f) => RULE_FILES.includes(posix.basename(f)));
  return { base: baseSha, rules, changedRules };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [base, out] = process.argv.slice(2);
  if (!base || !out) {
    console.error('usage: rules.mjs <base> <out dir>');
    process.exit(2);
  }
  try {
    const { base: sha, rules, changedRules } = baseRules(process.cwd(), base);
    for (const r of rules) {
      const dest = join(out, r.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, r.text);
    }
    console.log(JSON.stringify({ base: sha, rules: rules.map((r) => join(out, r.path)), changed_rules: changedRules }, null, 2));
  } catch (e) {
    console.error(`rules: ${e.message}`);
    process.exit(1);
  }
}
