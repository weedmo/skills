#!/usr/bin/env node
// pair-loop: turn the user-named implementer (`<cli>:<model>[@<effort>]`) into the shell
// line that runs it non-interactively with edit rights in the current repository.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const CLIS = ['claude', 'codex'];
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

export function parseAgent(spec) {
  const m = /^([a-z]+):([^@\s]+)(?:@([\w-]+))?$/.exec(spec ?? '');
  if (!m || !CLIS.includes(m[1])) throw new Error(`implementer must be <${CLIS.join('|')}>:<model>[@<effort>], got "${spec}"`);
  return { cli: m[1], model: m[2], effort: m[3] ?? null };
}

export function implLine({ agent, prompt, out }) {
  const a = parseAgent(agent);
  if (!prompt || !out) throw new Error('line needs --prompt and --out');
  const P = q(prompt), O = q(out), E = q(`${out}.err`);
  const eff = flag => (a.effort ? ` ${flag}${q(a.effort)}` : '');
  const command = a.cli === 'claude'
    ? `claude -p --model ${q(a.model)}${eff('--effort ')} --permission-mode acceptEdits --allowedTools "Read,Edit,Write,Grep,Glob,Bash" < ${P} > ${O} 2> ${E}`
    : `codex exec -m ${q(a.model)}${eff('-c model_reasoning_effort=')} -c approval_policy="never" -s workspace-write -o ${O} - < ${P} 2> ${E}`;
  return { ...a, command };
}

// Stops a run before round 1 when the CLI is missing or its sandbox cannot start here
// (codex then exits 0 having edited nothing).
export function checkAgent(agent) {
  const a = parseAgent(agent);
  if (spawnSync(a.cli, ['--version']).status !== 0) throw new Error(`${a.cli} is not on PATH or does not run`);
  if (a.cli === 'codex') {
    const r = spawnSync('codex', ['sandbox', '--', 'true'], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`the codex sandbox cannot start on this machine, so codex could not edit or run anything: ${r.stderr.trim()}`);
  }
  return a;
}

const USAGE = `usage: agent-line.mjs --impl <cli>:<model>[@<effort>] --prompt <file> --out <file>
       agent-line.mjs --impl <cli>:<model>[@<effort>] --check   the CLI runs on this machine
cli: ${CLIS.join(' | ')}   e.g. codex:gpt-6.2-sol@high, claude:opus`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  if (!args.length || args.includes('--help')) { console.log(USAGE); process.exit(args.length ? 0 : 2); }
  try {
    if (args.includes('--check')) console.log(JSON.stringify(checkAgent(opt('--impl'))));
    else console.log(JSON.stringify(implLine({ agent: opt('--impl'), prompt: opt('--prompt'), out: opt('--out') })));
  } catch (e) {
    console.error(`agent-line: ${e.message}`);
    process.exit(2);
  }
}
