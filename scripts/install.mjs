#!/usr/bin/env node
// weed-plugins installer
// Copies skill packs from this repo into the skill directories of supported
// AI coding CLIs. Zero dependencies; Node >= 18.
//
//   npx github:weedmo/skills                 # interactive
//   npx github:weedmo/skills --yes           # everything, everywhere
//   npx github:weedmo/skills --platforms claude-code,codex --plugins auto-loop
//
// weed-harness (the shared loop runtime: loop-report, model-routing,
// loop-gates) is always installed on every selected platform; its Claude
// Code-only setup is skipped elsewhere. Loop plugins
// are opt-in and available on every platform. The unlazy skill the loops
// verify with is ensured via `npx skills add` unless --no-unlazy is given;
// pstack (statechart, correct, no-comments) unless --no-pstack is given.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PLATFORMS = {
  "claude-code": {
    dir: (home) => path.join(home, ".claude", "skills"),
    note: "native SKILL.md discovery. If you already installed these as Claude plugins (/plugin install), skip this platform to avoid duplicate skills.",
  },
  codex: {
    dir: (home) => path.join(home, ".codex", "skills"),
    note: "native SKILL.md discovery; restart Codex to pick up new skills.",
  },
  opencode: {
    dir: (home) => path.join(home, ".config", "opencode", "skills"),
    note: "native SKILL.md discovery (skills/ directory).",
  },
  "gemini-cli": {
    dir: (home) => path.join(home, ".gemini", "skills"),
    note: "no native skill discovery - reference the skill files from ~/.gemini/GEMINI.md yourself.",
  },
  antigravity: {
    dir: (home) => path.join(home, ".antigravity", "skills"),
    note: "no native skill discovery confirmed - reference the skill files yourself; the loop plugins install only the shared PR skill here (pr-babysit).",
  },
  agents: {
    dir: (home) => path.join(home, ".agents", "skills"),
    note: "universal agent-skills directory read by tools that follow the ~/.agents/skills convention - skip this platform if you installed the plugins natively via Claude (/plugin install) or Codex (codex plugin add) to avoid duplicate skills.",
  },
};

const PLUGINS = {
  "weed-harness": {
    required: true,
    src: path.join(ROOT, "skills"),
    desc: "shared loop runtime (loop-report, model-routing, loop-gates) + Claude Code setup",
    skillPlatforms: {
      setup: ["claude-code"],
    },
  },
  // Loop plugins ship two roots: plugins/<name>-claude (Claude Code edition,
  // built on Workflow / Agent / Artifact) and plugins/<name>-codex (Codex,
  // OpenCode, gemini-cli, agents edition). The platform picks the root.
  // restrictSkills: per-platform allow-list. An empty list skips the plugin on
  // that platform; an absent key leaves the skillPlatforms filter unchanged.
  "matt-loop": {
    src: (platform) => path.join(ROOT, "plugins", `matt-loop-${platform === "claude-code" ? "claude" : "codex"}`, "skills"),
    desc: "matt-design + matt-auto (collaborative design, autonomous execution) + Matt skills",
    restrictSkills: { antigravity: ["pr-babysit"] },
  },
  "auto-loop": {
    src: (platform) => path.join(ROOT, "plugins", `auto-loop-${platform === "claude-code" ? "claude" : "codex"}`, "skills"),
    desc: "autocode (hypothesis-driven parallel code improvement loop)",
    restrictSkills: { antigravity: [] },
  },
};

const pluginSrc = (plugin, platform) => {
  const { src } = PLUGINS[plugin];
  return typeof src === "function" ? src(platform) : src;
};

// Per-platform companion files copied next to the skills: OpenCode's routing
// agents and Codex's routing agent roles (~/.codex/agents/*.toml).
const OPENCODE_ASSETS = {
  "matt-loop": [
    {
      src: path.join(ROOT, "plugins", "matt-loop-codex", "opencode", "agents"),
      dir: (home) => path.join(home, ".config", "opencode", "agents"),
      desc: "model-routing agents",
    },
  ],
};

const CODEX_ASSETS = {
  "matt-loop": [
    {
      src: path.join(ROOT, "plugins", "matt-loop-codex", "codex", "agents"),
      dir: (home) => path.join(home, ".codex", "agents"),
      desc: "routing agent roles",
    },
  ],
  "auto-loop": [
    {
      src: path.join(ROOT, "plugins", "auto-loop-codex", "codex", "agents"),
      dir: (home) => path.join(home, ".codex", "agents"),
      desc: "routing agent roles",
    },
  ],
};

const PLATFORM_ASSETS = { opencode: OPENCODE_ASSETS, codex: CODEX_ASSETS };

// Agent role files a release dropped; removed from the asset directory on install.
const LEGACY_AGENT_FILES = [
  // matt-loop question/decision delegate roles, removed in 9.0.0
  "matt-answer.toml",
  "matt-answer-deep.toml",
  "matt-answer.md",
  "matt-answer-deep.md",
];

const LEGACY_SKILLS = [
  // vendored Matt skills dropped in matt-loop 2.0.0 (harness diet B)
  "ask-matt",
  "merging-pr-queue",
  "qa",
  "request-refactor-plan",
  // weed-owned skills folded into loop-report, matt-design and pr-babysit (skill diet).
  // Dropped vendored Matt skills are not listed: their generic names may be the user's own install.
  "interview-report",
  "autocode-board",
  "design-map",
  "resolving-merge-conflicts",
  "auto_research",
  "find-skills",
  "harness-sync",
  "skill-subscribe",
  "super-loop",
  "workflow-plan",
];

// ---------- args ----------

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : null;
};

if (flag("help") || flag("h")) {
  console.log(`weed-plugins installer

Usage: npx github:weedmo/skills [options]

Options:
  --platforms <a,b|all>  Platforms to install to: ${Object.keys(PLATFORMS).join(", ")}
  --plugins <a,b|all|none>  Optional loop plugins (Claude Code setup is automatic)
  --yes                  Non-interactive; defaults to all platforms + all plugins
  --dry-run              Show what would be installed without writing
  --no-unlazy            Skip ensuring the unlazy skill (npx skills add Leonxlnx/unlazy -g)
  --no-pstack            Skip ensuring pstack (michael-denyer/pstack-claude) for Claude Code and Codex
  --home <dir>           Override home directory (mainly for testing)
  --help                 Show this help`);
  process.exit(0);
}

const HOME = opt("home") || os.homedir();
const DRY = flag("dry-run");

// ---------- selection ----------

function parseList(value, valid, label) {
  if (!value || value === "all") return [...valid];
  if (value === "none") return [];
  const picked = value.split(",").map((s) => s.trim()).filter(Boolean);
  for (const p of picked) {
    if (!valid.includes(p)) {
      console.error(`Unknown ${label}: ${p} (valid: ${valid.join(", ")})`);
      process.exit(1);
    }
  }
  return picked;
}

async function promptList(rl, title, items, descs) {
  console.log(`\n${title}`);
  items.forEach((name, i) => console.log(`  ${i + 1}) ${name}${descs[name] ? ` — ${descs[name]}` : ""}`));
  const answer = (await rl.question("Select (comma-separated numbers, empty = all): ")).trim();
  if (!answer) return [...items];
  const picked = [];
  for (const token of answer.split(",")) {
    const n = Number(token.trim());
    if (!Number.isInteger(n) || n < 1 || n > items.length) {
      console.error(`Invalid selection: ${token.trim()}`);
      process.exit(1);
    }
    picked.push(items[n - 1]);
  }
  return [...new Set(picked)];
}

const platformNames = Object.keys(PLATFORMS);
const optionalPlugins = Object.keys(PLUGINS).filter((p) => !PLUGINS[p].required);

let platforms;
let plugins;

if (flag("yes") || opt("platforms") || opt("plugins")) {
  platforms = parseList(opt("platforms"), platformNames, "platform");
  plugins = parseList(opt("plugins"), optionalPlugins, "plugin");
} else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  platforms = await promptList(rl, "Install to which platforms?", platformNames, {});
  const descs = Object.fromEntries(optionalPlugins.map((p) => [p, PLUGINS[p].desc]));
  console.log("\nClaude Code setup is installed automatically when that platform is selected.");
  plugins = await promptList(rl, "Install which additional plugins?", optionalPlugins, descs);
  rl.close();
}

// ---------- install ----------

function skillDirs(src) {
  if (!fs.existsSync(src)) return [];
  return fs
    .readdirSync(src, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(src, e.name, "SKILL.md")))
    .map((e) => e.name);
}

function installedSkillName(platform, skill) {
  if (platform !== "opencode") return skill;
  return skill.replaceAll("_", "-");
}

function normalizeOpenCodeSkill(skillDir, sourceName, installedName) {
  if (sourceName === installedName) return;
  const skillFile = path.join(skillDir, "SKILL.md");
  const content = fs.readFileSync(skillFile, "utf8");
  fs.writeFileSync(
    skillFile,
    content.replace(/^name:\s*.*$/m, `name: ${installedName}`),
  );
}

function installOpenCodeCommands(plugin, home) {
  if (plugin !== "matt-loop") return;
  const commandDir = path.join(home, ".config", "opencode", "command");
  const skills = skillDirs(pluginSrc(plugin, "opencode"));
  fs.mkdirSync(commandDir, { recursive: true });
  for (const skill of skills) {
    const command = `---\ndescription: Run the Matt Loop ${skill} workflow.\n---\n\nUse the \`${skill}\` skill to complete this request:\n\n$ARGUMENTS\n`;
    fs.writeFileSync(path.join(commandDir, `${skill}.md`), command);
  }
  console.log(`  ✓ ${plugin}/skill slash commands`);
}

function cleanupLegacyClaudeHook(home) {
  const settingsPath = path.join(home, ".claude", "settings.json");
  if (!fs.existsSync(settingsPath)) return;
  const data = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  const groups = data.hooks?.SessionStart;
  if (!Array.isArray(groups)) return;
  let changed = false;
  const cleanedGroups = [];
  for (const group of groups) {
    const hooks = Array.isArray(group.hooks) ? group.hooks : [];
    const cleanedHooks = hooks.filter((hook) => {
      const legacy = String(hook.command || "").includes("skill-subscribe/scripts/check.py");
      if (legacy) changed = true;
      return !legacy;
    });
    if (cleanedHooks.length > 0 || hooks.length === 0) {
      cleanedGroups.push(cleanedHooks.length === hooks.length ? group : { ...group, hooks: cleanedHooks });
    }
  }
  if (!changed) return;
  if (cleanedGroups.length > 0) data.hooks.SessionStart = cleanedGroups;
  else delete data.hooks.SessionStart;
  if (DRY) console.log("  - legacy skill-subscribe SessionStart hook");
  else fs.writeFileSync(settingsPath, `${JSON.stringify(data, null, 2)}\n`);
}

console.log(`\n${DRY ? "[dry-run] " : ""}Installing selected packages → ${platforms.join(", ")}\n`);

let failures = 0;
for (const platform of platforms) {
  const dest = PLATFORMS[platform].dir(HOME);
  const platformPlugins = ["weed-harness", ...plugins];
  console.log(`[${platform}] ${dest} (${platformPlugins.join(", ") || "cleanup only"})`);
  const legacySkills = [
    ...LEGACY_SKILLS,
    // Claude Code uses the built-in /ship and /steward instead of pr-babysit.
    ...(platform === "claude-code" ? ["pr-babysit"] : ["setup"]),
  ];
  const legacyDirs = platform === "opencode"
    ? [dest, path.join(HOME, ".config", "opencode", "skill")]
    : [dest];
  for (const legacyDir of legacyDirs) {
    for (const skill of legacySkills) {
      const legacyPath = path.join(legacyDir, skill);
      if (DRY) {
        console.log(`  - legacy ${legacyPath}`);
      } else {
        fs.rmSync(legacyPath, { recursive: true, force: true });
      }
    }
  }
  if (platform === "claude-code") {
    try {
      cleanupLegacyClaudeHook(HOME);
    } catch (err) {
      console.log(`  ✗ legacy hook cleanup: ${err.message}`);
      failures++;
    }
  }
  for (const plugin of platformPlugins) {
    const { skillPlatforms = {}, restrictSkills = {} } = PLUGINS[plugin];
    const allowed = restrictSkills[platform];
    if (Array.isArray(allowed) && allowed.length === 0) {
      console.log(`  ! ${plugin}: skipped for ${platform}`);
      continue;
    }
    const src = pluginSrc(plugin, platform);
    const skills = skillDirs(src).filter(
      (skill) =>
        (!skillPlatforms[skill] || skillPlatforms[skill].includes(platform)) &&
        (!allowed || allowed.includes(skill)),
    );
    if (skills.length === 0) {
      console.log(`  ! ${plugin}: no skills found at ${src}`);
      failures++;
      continue;
    }
    for (const skill of skills) {
      const installedName = installedSkillName(platform, skill);
      const from = path.join(src, skill);
      const to = path.join(dest, installedName);
      try {
        if (!DRY) {
          fs.mkdirSync(dest, { recursive: true });
          fs.rmSync(to, { recursive: true, force: true });
          // Skill assets ship; a skill's tests/ (and its fake CLIs) do not.
          fs.cpSync(from, to, { recursive: true, filter: (src) => path.basename(src) !== "tests" });
          if (platform === "opencode") {
            normalizeOpenCodeSkill(to, skill, installedName);
          }
        }
        const renamed = skill === installedName ? "" : ` → ${installedName}`;
        console.log(`  ✓ ${plugin}/${skill}${renamed}`);
      } catch (err) {
        console.log(`  ✗ ${plugin}/${skill}: ${err.message}`);
        failures++;
      }
    }
  }
  const platformAssets = PLATFORM_ASSETS[platform];
  if (platformAssets) {
    for (const plugin of platformPlugins) {
      for (const assets of platformAssets[plugin] || []) {
        if (!fs.existsSync(assets.src)) continue;
        if (DRY) {
          console.log(`  ✓ ${plugin}/${assets.desc}`);
          continue;
        }
        const assetDest = assets.dir(HOME);
        try {
          fs.mkdirSync(assetDest, { recursive: true });
          for (const legacy of LEGACY_AGENT_FILES) fs.rmSync(path.join(assetDest, legacy), { force: true });
          for (const entry of fs.readdirSync(assets.src, { withFileTypes: true })) {
            if (!entry.isFile()) continue;
            fs.cpSync(path.join(assets.src, entry.name), path.join(assetDest, entry.name));
          }
          console.log(`  ✓ ${plugin}/${assets.desc}`);
        } catch (err) {
          console.log(`  ✗ ${plugin}/${assets.desc}: ${err.message}`);
          failures++;
        }
      }
    }
  }
  if (platform === "opencode") {
    for (const plugin of platformPlugins) {
      if (DRY) {
        if (plugin === "matt-loop") console.log(`  ✓ ${plugin}/skill slash commands`);
        continue;
      }
      try {
        installOpenCodeCommands(plugin, HOME);
      } catch (err) {
        console.log(`  ✗ ${plugin}/skill slash commands: ${err.message}`);
        failures++;
      }
    }
  }
  console.log(`  note: ${PLATFORMS[platform].note}\n`);
}

// ---------- unlazy ----------
// The loops' completion gates (see skills/loop-gates) run on the upstream
// unlazy skill. It is not vendored; `npx skills add` links it into
// ~/.agents/skills and the per-CLI skill dirs, so one install serves every
// platform selected above.
function unlazyPresent(home) {
  return [
    path.join(home, ".claude", "skills", "unlazy"),
    path.join(home, ".codex", "skills", "unlazy"),
    path.join(home, ".agents", "skills", "unlazy"),
  ].some((dir) => fs.existsSync(path.join(dir, "scripts", "gate-check.mjs")));
}

if (!flag("no-unlazy")) {
  if (unlazyPresent(HOME)) {
    console.log("[unlazy] present");
  } else if (DRY) {
    console.log("[unlazy] would run: npx --yes skills add Leonxlnx/unlazy -g -y");
  } else {
    console.log("[unlazy] installing: npx --yes skills add Leonxlnx/unlazy -g -y");
    const r = spawnSync("npx", ["--yes", "skills", "add", "Leonxlnx/unlazy", "-g", "-y"], {
      stdio: "inherit",
      env: { ...process.env, HOME },
    });
    if (r.status === 0 && unlazyPresent(HOME)) console.log("  ✓ unlazy");
    else console.log("  ! unlazy not installed — run `npx skills add Leonxlnx/unlazy -g` yourself; the loops verify without gates until then");
  }
}

// ---------- pstack ----------
// matt-fix, the loops' no-comments pass and pr-visual's statecharts call
// pstack skills. Claude Code and Codex get the native plugin; other platforms
// get the upstream installer line. Its SessionStart routing to poteto-mode is
// turned off (`session hook: off`) unless the user's sheet already sets it, so
// the loops stay the only router.
const PSTACK = "pstack@pstack-claude";
// pstack is pinned to one reviewed commit (pstack.lock.json); a weekly workflow
// proposes lock bumps as PRs. Claude Code takes `owner/repo@<sha>` (v2.1.324+),
// Codex `--ref <sha>`; neither moves a SHA-pinned marketplace on update.
const PSTACK_LOCK = JSON.parse(fs.readFileSync(path.join(ROOT, "pstack.lock.json"), "utf8"));
const PSTACK_REPO = PSTACK_LOCK.repo;
const PSTACK_SHA = PSTACK_LOCK.commit;
const readText = (file) => {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
};
// The CLIs honour these variables; --home (tests) wins over them.
const claudeDir = (home) => (opt("home") ? null : process.env.CLAUDE_CONFIG_DIR) || path.join(home, ".claude");
const codexDir = (home) => (opt("home") ? null : process.env.CODEX_HOME) || path.join(home, ".codex");
const PSTACK_NATIVE = {
  "claude-code": {
    bin: "claude",
    present: (home) => readText(path.join(claudeDir(home), "plugins", "installed_plugins.json")).includes(PSTACK),
    pinned: (home) => {
      try {
        return JSON.parse(readText(path.join(claudeDir(home), "plugins", "known_marketplaces.json")))["pstack-claude"]?.source?.ref === PSTACK_SHA;
      } catch {
        return false;
      }
    },
    steps: [["plugin", "marketplace", "add", `${PSTACK_REPO}@${PSTACK_SHA}`], ["plugin", "install", PSTACK]],
    sheet: (home) => path.join(claudeDir(home), "pstack-models.md"),
  },
  codex: {
    bin: "codex",
    present: (home) => fs.existsSync(path.join(codexDir(home), "plugins", "cache", "pstack-claude")),
    pinned: (home) => {
      const block = readText(path.join(codexDir(home), "config.toml")).match(/^\[marketplaces\.pstack-claude\]\n((?:(?!\[).*\n?)*)/m);
      return Boolean(block) && new RegExp(`^ref\\s*=\\s*"${PSTACK_SHA}"`, "m").test(block[1]);
    },
    steps: [["plugin", "marketplace", "add", PSTACK_REPO, "--ref", PSTACK_SHA], ["plugin", "add", PSTACK]],
    sheet: (home) => path.join(codexDir(home), "pstack-models.md"),
  },
};
const PSTACK_OTHER = { opencode: "opencode", antigravity: "agy", "gemini-cli": "skills", agents: "skills" };
// Runtimes whose pstack install brings the routing hook; the sheet is written
// ahead of the printed install line so the hook starts off.
const PSTACK_OTHER_SHEET = {
  opencode: (home) => path.join(opt("home") ? path.join(home, ".config") : process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "opencode", "pstack-models.md"),
  antigravity: (home) => path.join(home, ".gemini", "config", "pstack-models.md"),
};

function pstackHookOff(file) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (/^session hook:/m.test(text)) return;
  if (DRY) return console.log(`  would add 'session hook: off' to ${file}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${text}${text && !text.endsWith("\n") ? "\n" : ""}session hook: off\n`);
  console.log(`  ✓ pstack routing hook off (${file})`);
}

if (!flag("no-pstack")) {
  for (const platform of platforms.filter((p) => PSTACK_NATIVE[p])) {
    const { bin, present, pinned, sheet } = PSTACK_NATIVE[platform];
    // Installed but not on the locked commit: remove the marketplace, then add it pinned.
    const repin = present(HOME) && !pinned(HOME);
    const steps = repin ? [["plugin", "marketplace", "remove", "pstack-claude"], ...PSTACK_NATIVE[platform].steps] : PSTACK_NATIVE[platform].steps;
    if (present(HOME) && !repin) console.log(`[pstack] ${platform}: present at ${PSTACK_SHA.slice(0, 12)}`);
    else if (DRY) console.log(`[pstack] ${platform}: would run ${steps.map((a) => `${bin} ${a.join(" ")}`).join(" && ")}`);
    else if (spawnSync(bin, ["--version"], { stdio: "ignore" }).status !== 0) {
      console.log(`[pstack] ${platform}: ${bin} not on PATH — install later with: ${steps.map((a) => `${bin} ${a.join(" ")}`).join(" && ")}`);
    } else {
      console.log(`[pstack] ${platform}: ${repin ? "pinning" : "installing"} ${PSTACK} at ${PSTACK_SHA.slice(0, 12)}`);
      // The CLI must write where the presence check and the sheet look.
      const env = { ...process.env, HOME, CLAUDE_CONFIG_DIR: claudeDir(HOME), CODEX_HOME: codexDir(HOME) };
      const ok = steps.every((a) => spawnSync(bin, a, { stdio: "inherit", env }).status === 0);
      console.log(ok ? `  ✓ pstack (${platform})` : `  ! pstack not installed for ${platform} — matt-fix and the no-comments pass report it skipped until then`);
    }
    pstackHookOff(sheet(HOME));
  }
  for (const platform of platforms.filter((p) => PSTACK_OTHER_SHEET[p])) pstackHookOff(PSTACK_OTHER_SHEET[platform](HOME));
  const other = [...new Set(platforms.map((p) => PSTACK_OTHER[p]).filter(Boolean))];
  if (other.length) console.log(`[pstack] for ${other.join(", ")} run: npx open-pstack --only ${other.join(",")}`);
}

if (failures > 0) {
  console.error(`Done with ${failures} failure(s).`);
  process.exit(1);
}
console.log("Done. Restart each CLI so new skills are discovered.");
