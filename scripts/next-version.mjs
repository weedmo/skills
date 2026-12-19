#!/usr/bin/env node
// The version a push to main releases, from the commits since the last v* tag:
//   major — the version was raised by hand in the change (a shift in how the harness works),
//           or a commit message says [major]
//   minor — a skill directory under runtime/skills is new since the tag
//   patch — everything else (refactors, fixes, docs, model-driven rewrites)
// Prints nothing when there is nothing to release.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const parse = v => v.split('.').map(Number);
const newer = (a, b) => { const [x, y] = [parse(a), parse(b)]; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

export function nextVersion({ tag, current, messages, skillsBefore, skillsNow }) {
  if (!tag) return current;
  const last = tag.replace(/^v/, '');
  if (newer(current, last)) return current;
  if (current !== last) throw new Error(`manifest version ${current} is behind the last tag ${tag}`);
  if (!messages.length) return null;
  const [major, minor, patch] = parse(last);
  if (messages.some(m => m.includes('[major]'))) return `${major + 1}.0.0`;
  if (skillsNow.some(s => !skillsBefore.includes(s))) return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = process.cwd();
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
  let tag = '';
  try { tag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*'); } catch { /* first release */ }
  const lines = s => s ? s.split('\n').filter(Boolean) : [];
  const skills = ref => lines(git('ls-tree', '--name-only', `${ref}:runtime/skills`));
  const v = nextVersion({
    tag,
    current: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
    messages: tag ? lines(git('log', '--format=%B%x00', `${tag}..HEAD`)).join('\n').split('\0').map(m => m.trim()).filter(Boolean) : [],
    skillsBefore: tag ? skills(tag) : [],
    skillsNow: skills('HEAD'),
  });
  if (v) console.log(v);
}
