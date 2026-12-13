import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const files = ['package.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.claude-plugin/marketplace.json'];
const data = files.map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
let version = process.argv[2];
if (version === 'patch') version = data[0].version.replace(/\d+$/, n => String(Number(n)+1));
if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw Error('Expected x.y.z or patch');
data.at(-1).plugins[0].version = version;
data.forEach((item,i) => fs.writeFileSync(files[i], JSON.stringify({...item,version},null,2)+'\n'));

for (const file of ['README.md','docs/skills-hooks-reference.html']) {
  const text = fs.readFileSync(file,'utf8').replace(/weed-harness \d+\.\d+\.\d+/g,'weed-harness '+version);
  fs.writeFileSync(file,text);
}
