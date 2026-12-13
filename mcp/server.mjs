import {createInterface} from 'node:readline';
import {readFileSync} from 'node:fs';
import {invoke,tools} from '../runtime/measurements.mjs';

const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)));
const protocols=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const reply = (id,body) => process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...body})+'\n');
let initialized=false;
for await (const line of createInterface({input:process.stdin})) {
  let msg;
  try { msg=JSON.parse(line); }
  catch { reply(null,{error:{code:-32700,message:'Parse error'}}); continue; }
  if (msg?.jsonrpc!=='2.0' || typeof msg.method!=='string') {
    reply(null,{error:{code:-32600,message:'Invalid request'}}); continue;
  }
  const {id,method,params}=msg;
  if (id===undefined) continue;
  const fail=(code,message)=>reply(id,{error:{code,message}});
  if (method==='initialize') {
    const requested=params?.protocolVersion;
    initialized=true;
    reply(id,{result:{protocolVersion:protocols.includes(requested)?requested:protocols[0],
      capabilities:{tools:{}},serverInfo:{name:'weed-harness',version}}});
  } else if (method==='ping') reply(id,{result:{}});
  else if (!['tools/list','tools/call'].includes(method)) fail(-32601,'Method not found');
  else if (!initialized) fail(-32002,'Initialize first');
  else if (method==='tools/list') {
    reply(id,{result:{tools:Object.entries(tools).map(([name,{description,inputSchema}])=>({name,description,inputSchema}))}});
  } else {
    try {
      const text=JSON.stringify(invoke(params?.name,params?.arguments));
      reply(id,{result:{content:[{type:'text',text}]}});
    } catch (err) { fail(-32602,err.message); }
  }
}
