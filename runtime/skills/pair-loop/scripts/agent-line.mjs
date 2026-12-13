#!/usr/bin/env node
// pair-loop: turn a user-chosen agent (`<cli>:<model>[@<effort>]`) into the shell line that
// runs it as implementer (may edit) or reviewer (read-only), and normalise whatever the
// reviewer CLI printed into the review-gate round input.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateFinding } from '../../review-gate/scripts/rounds.mjs';

export const CLIS = ['claude', 'codex', 'grok', 'opencode', 'gemini'];
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

export function parseAgent(spec) {
  if (spec === 'session') return { cli: 'session', model: null, effort: null };
  const m = /^([a-z]+):([^@\s]+)(?:@([\w-]+))?$/.exec(spec ?? '');
  if (!m || !CLIS.includes(m[1])) throw new Error(`agent must be "session" or <${CLIS.join('|')}>:<model>[@<effort>], got "${spec}"`);
  if (m[1] === 'gemini' && m[3]) throw new Error('gemini takes no effort; drop the @ part');
  return { cli: m[1], model: m[2], effort: m[3] ?? null };
}

// The two roles must be different models: same CLI and model is the writer reviewing itself.
export function checkPair(implSpec, reviewSpec) {
  const impl = parseAgent(implSpec), review = parseAgent(reviewSpec);
  if (impl.cli === 'session' && review.cli === 'session') throw new Error('name a model for at least one role; both cannot be the session');
  if (impl.cli === review.cli && impl.model === review.model) throw new Error(`implementer and reviewer are the same model (${implSpec}); pick two`);
  return { impl, review };
}

export function line({ role, agent, prompt, out, schema }) {
  const a = typeof agent === 'string' ? parseAgent(agent) : agent;
  if (a.cli === 'session') throw new Error('the session runs its own role; there is no line to launch');
  if (role !== 'impl' && role !== 'review') throw new Error('role must be impl or review');
  if (!prompt || !out) throw new Error('line needs --prompt and --out');
  const review = role === 'review';
  if (review && !schema && ['claude', 'codex', 'grok'].includes(a.cli)) throw new Error(`${a.cli} review needs --schema`);
  const P = q(prompt), O = q(out), E = q(`${out}.err`), S = schema && q(schema);
  const eff = flag => (a.effort ? ` ${flag}${q(a.effort)}` : '');
  const command = {
    claude: () => `claude -p --model ${q(a.model)}${eff('--effort ')} ` + (review
      ? `--output-format json --json-schema "$(cat ${S})" --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)"`
      : `--permission-mode acceptEdits --allowedTools "Read,Edit,Write,Grep,Glob,Bash"`) + ` < ${P} > ${O} 2> ${E}`,
    codex: () => `codex exec -m ${q(a.model)}${eff('-c model_reasoning_effort=')} -c approval_policy="never" ` + (review
      ? `-s read-only --output-schema ${S}` : `-s workspace-write`) + ` -o ${O} - < ${P} 2> ${E}`,
    grok: () => `grok --prompt-file ${P} -m ${q(a.model)}${eff('--reasoning-effort ')} --deny 'MCPTool(*)' --no-subagents --output-format json ` + (review
      ? `--permission-mode plan --tools read_file,list_dir,grep --disable-web-search --json-schema "$(cat ${S})"`
      : `--permission-mode acceptEdits`) + ` > ${O} 2> ${E}`,
    opencode: () => `opencode run -m ${q(a.model)}${eff('--variant ')}${review ? ' --agent plan' : ''} "$(cat ${P})" > ${O} 2> ${E}`,
    gemini: () => `gemini -m ${q(a.model)} --approval-mode ${review ? 'plan -o json' : 'auto_edit'} -p "$(cat ${P})" > ${O} 2> ${E}`,
  }[a.cli]();
  return { ...a, role, command };
}

// Every balanced {...} block in a text, outermost first.
function* blocks(text) {
  for (let i = text.indexOf('{'); i >= 0; i = text.indexOf('{', i + 1)) {
    let depth = 0, str = false;
    for (let j = i; j < text.length; j++) {
      const c = text[j];
      if (str) { if (c === '\\') j++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { yield text.slice(i, j + 1); break; }
    }
  }
}

// CLIs wrap the answer differently (bare JSON, structured_output, a text field, prose
// around a fenced block). Take the first object anywhere inside that carries findings[].
export function extractFindings(raw) {
  const seen = v => {
    if (typeof v === 'string') return fromText(v);
    if (!v || typeof v !== 'object') return null;
    if (!Array.isArray(v) && Array.isArray(v.findings)) return v.findings;
    for (const x of Object.values(v)) { const f = seen(x); if (f) return f; }
    return null;
  };
  const fromText = text => {
    for (const b of blocks(text)) {
      let v; try { v = JSON.parse(b); } catch { continue; }
      const f = seen(v); if (f) return f;
    }
    return null;
  };
  const findings = fromText(raw);
  if (!findings) throw new Error('no {"findings": [...]} object in the reviewer output');
  findings.forEach(validateFinding);
  return findings.map(f => ({ id: '', line: null, ...f }));
}

const USAGE = `usage:
  agent-line.mjs check --impl <agent> --review <agent>
  agent-line.mjs line --role impl|review --agent <agent> --prompt <file> --out <file> [--schema <file>]
  agent-line.mjs wrap --agent <agent> <raw> <out.json>
agent: session | <${CLIS.join('|')}>:<model>[@<effort>]   e.g. codex:gpt-6.2-sol@high, opencode:google/gemini-3-pro`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, ...rest] = process.argv.slice(2);
  const opt = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
  try {
    if (cmd === 'check') console.log(JSON.stringify(checkPair(opt('--impl'), opt('--review'))));
    else if (cmd === 'line') console.log(JSON.stringify(line({ role: opt('--role'), agent: opt('--agent'), prompt: opt('--prompt'), out: opt('--out'), schema: opt('--schema') })));
    else if (cmd === 'wrap') {
      const [raw, out] = rest.filter((x, i) => !x.startsWith('--') && rest[i - 1] !== '--agent');
      if (!raw || !out) throw new Error('wrap needs --agent <agent> <raw> <out.json>');
      const a = parseAgent(opt('--agent'));
      const findings = extractFindings(readFileSync(raw, 'utf8'));
      writeFileSync(out, JSON.stringify({ reviewer: { family: a.cli, model: a.model, effort: a.effort }, findings }, null, 2) + '\n');
      console.log(`${findings.length} findings from ${a.cli}:${a.model}`);
    } else { console.log(USAGE); process.exit(cmd === '--help' || cmd === '-h' ? 0 : 2); }
  } catch (e) {
    console.error(`agent-line: ${e.message}`);
    process.exit(2);
  }
}
