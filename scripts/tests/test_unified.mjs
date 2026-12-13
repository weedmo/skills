import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {invoke} from '../../runtime/measurements.mjs';

const read = file => fs.readFileSync(file,'utf8');
const json = file => JSON.parse(read(file));
function checkEntries(dir, host) {
  const expected=['autocode','matt-auto','matt-design','matt-fix','pair-loop',host==='claude'?'setup':'pr-babysit'];
  assert.deepEqual(fs.readdirSync(dir).sort(),expected);
  for (const name of expected) {
    const entry=path.join(dir,name);
    const links=[...read(path.join(entry,'SKILL.md')).matchAll(/\]\(([^)]+)\)/g)];
    assert.equal(links.length,2);
    for (const [,link] of links) assert.ok(fs.existsSync(path.resolve(entry,link)),link);
  }
}
for (const host of ['claude','codex']) {
  test(host+' native manifest and standalone install',t=>{
    const manifest=json('.'+host+'-plugin/plugin.json');
    assert.equal(manifest.name,'weed-harness');
    checkEntries(manifest.skills,host);
    const home=fs.mkdtempSync(path.join(os.tmpdir(),'weed-test-'));
    t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
    execFileSync(process.execPath,['scripts/install.mjs','--home',home,'--platforms',host==='claude'?'claude-code':host,'--no-unlazy','--no-pstack']);
    checkEntries(path.join(home,'.'+host,'skills'),host);
    const bundle=path.join(home,'.'+host,'weed-harness-runtime');
    assert.equal(fs.existsSync(path.join(bundle,'runtime/skills/setup')),host==='claude');
    assert.ok(fs.existsSync(path.join(bundle,'runtime',host,'skills/autocode/references/run.md')));
  });
  test(host+' MCP handshake, tools and errors',()=>{
    const config=json(host==='claude'?'.mcp.json':json('.codex-plugin/plugin.json').mcpServers).mcpServers['weed-harness'];
    const args=config.args.map(a=>a.replace('${CLAUDE_PLUGIN_ROOT}',process.cwd()));
    const messages=[
      ['initialize',{protocolVersion:'2025-06-18'}],['notifications/initialized'],['tools/list'],
      ['tools/call',{name:'check_gates',arguments:{verdicts:[true,false]}}],
      ['tools/call',{name:'check_gates',arguments:{verdicts:[]}}],['ping']
    ].map(([method,params],i)=>JSON.stringify({jsonrpc:'2.0',method,params,id:i===1?undefined:i}));
    const result=execFileSync(config.command,args,{cwd:config.cwd||os.tmpdir(),input:messages.join('\n')+'\n',encoding:'utf8'}).trim().split('\n').map(line=>JSON.parse(line));
    assert.equal(result[0].result.serverInfo.version,json('package.json').version);
    assert.equal(result[0].result.protocolVersion,'2025-06-18');
    assert.equal(result[1].result.tools.length,4);
    assert.deepEqual(JSON.parse(result[2].result.content[0].text),{passed:false,failed:[1]});
    assert.equal(result[3].error.code,-32602);
    assert.deepEqual(result[4].result,{});
  });
}
test('median, zero baseline, direction and missing fixtures',()=>{
  assert.equal(invoke('compare_results',{baseline:[10,10,900],candidate:[7,9],direction:'lower'}).improvementPercent,20);
  assert.equal(invoke('compare_results',{baseline:[0],candidate:[9],direction:'higher'}).improvementPercent,null);
  assert.deepEqual(invoke('verify_equivalence',{expected:[{x:1},null],actual:[{x:1}]}).mismatches,[1]);
  assert.throws(()=>invoke('compare_results',{baseline:['10'],candidate:[9],direction:'higher'}));
  assert.throws(()=>invoke('constructor',{}));
});
test('change preview escapes supplied titles',()=>{
  const {html}=invoke('render_changes',{title:'<unsafe>',base:'a',head:'b',points:[{title:'T',what:'Change'}]});
  assert.ok(html.includes('&lt;unsafe&gt;'));
  assert.ok(!html.includes('<unsafe>'));
});
test('all shipping paths use repository policy',()=>{
  assert.match(read('runtime/guide.md'),/PULL_REQUEST_TEMPLATE/);
  assert.match(read('runtime/skills/matt-fix/SKILL.md'),/repository PR policy/);
  for(const host of ['claude','codex']) {
    const root='runtime/'+host+'/skills/';
    assert.match(read(root+'autocode/references/run.md'),/repository PR policy/);
    assert.match(read(root+'matt-auto/references/ship.md'),/repository policy/);
  }
});
