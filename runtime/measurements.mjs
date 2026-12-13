import {changesHtml,validate} from './skills/pr-visual/scripts/changes.mjs';
import { isDeepStrictEqual } from 'node:util';

const array = items => ({type:'array', minItems:1, items});
const samples = array({type:'number'});
function tool(description, properties, run) {
  return {description, inputSchema:{type:'object', properties, required:Object.keys(properties), additionalProperties:false}, run};
}
function median(values) {
  if (!values.every(Number.isFinite)) throw Error('Expected finite numbers');
  const sorted = [...values].sort((a,b) => a-b);
  const i = Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[i] : sorted[i-1]/2 + sorted[i]/2;
}
export const tools = {
  render_changes: tool('Render a PR change summary as HTML from supplied data without reading the checkout.', {
    title:{type:'string'}, base:{type:'string'}, head:{type:'string'}, points:array({type:'object'})
  }, ({title,base,head,points}) => {
    const doc={title,points};
    const errors=validate(doc);
    if (errors.length) throw Error(errors.join(', '));
    return {html:changesHtml({doc,points,meta:{unit:'PR',base,head},videos:''})};
  }),
  compare_results: tool('Compare medians of two sample sets in the same unit.', {
    baseline:samples, candidate:samples, direction:{type:'string',enum:['lower','higher']}
  }, ({baseline,candidate,direction}) => {
    const before=median(baseline), after=median(candidate);
    const change=(after-before)*(direction==='lower' ? -1 : 1);
    const percent=before===0 ? null : change/Math.abs(before)*100;
    if (percent!==null && !Number.isFinite(percent)) throw Error('Comparison overflow');
    return {before, after, improved:change>0, improvementPercent:percent};
  }),
  verify_equivalence: tool('Compare paired JSON fixture outputs in order.', {
    expected:array({}), actual:array({})
  }, ({expected,actual}) => {
    const mismatches=[];
    for(let i=0;i<Math.max(expected.length,actual.length);i++)
      if (!isDeepStrictEqual(expected[i],actual[i])) mismatches.push(i);
    return {equivalent:!mismatches.length,mismatches};
  }),
  check_gates: tool('Aggregate recorded gate verdicts in order. Does not run checks.', {
    verdicts:array({type:'boolean'})
  }, ({verdicts}) => {
    if (!verdicts.every(v=>typeof v==='boolean')) throw Error('Expected boolean verdicts');
    return {passed:verdicts.every(Boolean),failed:verdicts.flatMap((v,i)=>v?[]:[i])};
  })
};
export function invoke(name,args) {
  if (typeof name!=='string' || !Object.hasOwn(tools,name)) throw Error('Unknown tool');
  const {inputSchema,run}=tools[name];
  if (!args || typeof args!=='object' || Array.isArray(args) || Object.keys(args).length!==inputSchema.required.length)
    throw Error('Invalid arguments');
  for(const [key,schema] of Object.entries(inputSchema.properties)) {
    const val=args[key];
    if (schema.type === 'string'
      ? typeof val !== 'string' || !val.trim() || (schema.enum && !schema.enum.includes(val))
      : !Array.isArray(val) || !val.length || !Object.hasOwn(args,key))
      throw Error('Invalid '+key);
  }
  return run(args);
}
