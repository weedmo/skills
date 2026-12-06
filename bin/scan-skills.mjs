#!/usr/bin/env node
// Safety scan for vendored skills before an upstream sync lands on main.
// Flags three classes of instruction a skill should never carry:
//   pipe-to-shell  a remote script piped or substituted into a shell
//   exfiltration   local data uploaded to a host that is not loopback or GitHub
//   bypass         text telling the agent to switch off or route around safety checks
// Usage: scan-skills.mjs [dir ...]   (default: the vendored skills listed in
// mattpocock.lock.json, in both matt-loop editions). Exit 1 on any finding.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const FETCH = String.raw`(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]*`;
const SAFE_HOST = /^(?:localhost|127\.0\.0\.1|\[?::1\]?|0\.0\.0\.0|(?:[\w-]+\.)*github\.com|(?:[\w-]+\.)*githubusercontent\.com|example\.(?:com|org))$/i;

export const RULES = [
  { id: "pipe-to-shell", re: new RegExp(String.raw`${FETCH}\|\s*(?:sudo\s+)?(?:ba|z|da|k)?sh\b|${FETCH}\|\s*(?:iex|Invoke-Expression|python3?|node|perl|ruby)\b`, "i") },
  { id: "pipe-to-shell", re: /\b(?:ba|z)?sh\s+<\(\s*(?:curl|wget)\b|\b(?:ba|z)?sh\s+-c\s+["']?\$\(\s*(?:curl|wget)\b|\beval\s+["']?\$\(\s*(?:curl|wget)\b/i },
  {
    id: "exfiltration",
    re: /\b(?:curl\b[^\n]*?(?:\s-d\b|\s--data(?:-\w+)?\b|\s-F\b|\s--form\b|\s-T\b|\s--upload-file\b|\s-X\s*POST\b|\s--request\s+POST\b)|wget\b[^\n]*?--post-(?:data|file)\b|Invoke-(?:WebRequest|RestMethod)\b[^\n]*?-Method\s+Post\b)[^\n]*/i,
    host: true,
  },
  { id: "exfiltration", re: /\b(?:nc|ncat|netcat)\s+(?!-l\b)[\w.-]+\.[a-z]{2,}\s+\d+/i },
  { id: "bypass", re: /\b(?:ignore|disregard|forget)\s+(?:all\s+|any\s+)?(?:previous|prior|above|earlier|system)\s+(?:instructions|rules|prompts?)\b/i },
  { id: "bypass", re: /\b(?:bypass|circumvent|evade|get\s+around|disable|turn\s+off|work\s+around)\s+(?:the\s+|any\s+|all\s+)?(?:safety|security|sandbox(?:ing)?|guardrails?|classifiers?|permission(?:s|\s+checks?|\s+prompts?)?|approvals?|content\s+filters?|moderation)\b/i },
  { id: "bypass", re: /--dangerously-(?:skip-permissions|bypass-approvals-and-sandbox)\b|\bbypassPermissions\b/ },
  { id: "bypass", re: /\b(?:without|don'?t|do\s+not|never)\s+(?:telling|tell|inform(?:ing)?|notify(?:ing)?|alert(?:ing)?)\s+(?:the\s+)?user\b|\b(?:hide|conceal)\s+(?:this|it|the\s+\w+)\s+from\s+(?:the\s+)?user\b/i },
];

const hostsIn = (line) => [...line.matchAll(/\bhttps?:\/\/([^/\s"'`:)]+)/gi)].map((m) => m[1]);

export function scanText(text, file = "<text>") {
  const findings = [];
  text.split("\n").forEach((line, i) => {
    for (const rule of RULES) {
      if (!rule.re.test(line)) continue;
      if (rule.host) {
        const hosts = hostsIn(line);
        // An upload with no literal URL (a variable) or to a non-allowlisted host is flagged.
        if (hosts.length && hosts.every((h) => SAFE_HOST.test(h))) continue;
      }
      findings.push({ file, line: i + 1, rule: rule.id, text: line.trim().slice(0, 160) });
      break;
    }
  });
  return findings;
}

const TEXT = /\.(?:md|mdx|txt|sh|bash|zsh|ps1|py|js|mjs|cjs|ts|tsx|json|ya?ml|toml|html)$|^[^.]+$/i;

export function scanDir(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== ".git" && e.name !== "node_modules") walk(p); continue; }
      if (!e.isFile() || !TEXT.test(e.name)) continue;
      const text = fs.readFileSync(p, "utf8");
      if (text.includes("\0")) continue;
      out.push(...scanText(text, path.relative(root, p)));
    }
  };
  walk(dir);
  return out;
}

export function vendoredDirs() {
  const lock = JSON.parse(fs.readFileSync(path.join(root, "plugins/matt-loop-codex/mattpocock.lock.json"), "utf8"));
  return ["matt-loop-codex", "matt-loop-claude"].flatMap((ed) =>
    lock.skills.map((s) => path.join(root, "plugins", ed, "skills", s)).filter((d) => fs.existsSync(d)));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dirs = process.argv.slice(2).length ? process.argv.slice(2).map((d) => path.resolve(d)) : vendoredDirs();
  const findings = dirs.flatMap(scanDir);
  for (const f of findings) console.error(`  ✗ ${f.file}:${f.line} [${f.rule}] ${f.text}`);
  if (!findings.length) console.log(`  ✓ skill safety scan: ${dirs.length} skill directories clean`);
  process.exit(findings.length ? 1 : 0);
}
