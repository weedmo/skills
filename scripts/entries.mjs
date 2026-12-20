import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
const shared = ['design','teach-me','pair-loop','auto-loop','fix-anything','zoom-out'];
const ENTRIES = {claude:[...shared,'setup'], codex:[...shared,'pr-babysit']};
for (const [host,entries] of Object.entries(ENTRIES)) {
  const base = path.join(root,'adapters',host,'skills');
  for (const name of entries) {
    const source = 'runtime/skills/'+name+'/SKILL.md';
    const front = fs.readFileSync(path.join(root,source),'utf8').match(/^---\n[\s\S]*?\n---\n/)[0];
    const text = front + `
Read [the shared guide](../../../../runtime/guide.md), then follow
[the ${name} procedure](../../../../${source}) with the original arguments.
Resolve its relative links from the procedure's own directory.
`;
    const file = path.join(base,name,'SKILL.md');
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(file) || fs.readFileSync(file,'utf8') !== text) throw Error('Regenerate '+file+' with node scripts/entries.mjs');
    } else {
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,text);
    }
  }
  for (const name of fs.readdirSync(base)) if (!entries.includes(name)) throw Error('Unexpected entry '+name);
}
