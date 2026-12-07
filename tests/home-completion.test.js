import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {runUnitRule,runUnitRuleChain} from '../src/unit-rules.js';
import {specializeResourceProperties} from '../src/resource-properties.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const completion=json('assets/rules/home-completion.json'),initial=json('assets/rules/resource-init.json');
const globalDefinitions=json('assets/rules/global-bins.json'),bootstrap=json('assets/regions/cape-trinity/1027-globals.json');
function setup(asset,binding=completion.assets[asset].bindings[0]){
 const properties=completion.assets[asset];
 const resources=[...new Set(Object.values(completion.rules).flatMap(r=>[
  ...r.scopes.global.map(op=>op.resource),...r.fromBinOperations.filter(op=>op.sourceScopeIndex===3).map(op=>op.sourceResource),
  ...r.propertyOperations.filter(op=>op.opId===14).flatMap(op=>properties.keyProperties[op.property.toString(16).padStart(8,'0')]?.slice(0,1)??[])
 ]))];
 const events=[];
 const sink=completion.sinks[binding.sink],flags=sink['0a810f29'].reduce((value,bit,i)=>sink['0a810f2a'][i]?value|(1n<<BigInt(bit)):value,0n);
 return {events,context:{...properties,completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[asset]).bins,global:selectedGlobalBins(globalDefinitions,bootstrap,resources),localFlags:flags,boundTransaction:null,emitEvent:event=>events.push(event)}};
}

test('original move-in intake fills declared household capacities along the unbound path for four installed residential variants',()=>{
 assert.equal(Object.keys(completion.assets).length,18);assert.equal(Object.keys(completion.rules).length,94);
 const legacy=Object.keys(completion.assets).filter(asset=>completion.assets[asset].bindings.some(row=>row.sink==='bbaad3d0'));assert.equal(legacy.length,4);
 for(const asset of legacy){
  const {context}=setup(asset);assert.equal(context.local.get(0xc34ce87f).amount,0);
  const before=JSON.stringify(completion),{trace}=runUnitRuleChain(completion.rules,completion.root,context);
  assert.equal(trace.length,33);assert.equal(trace.at(-1).nextRule,'00000000');
  assert.deepEqual(context.local.get(0xc34ce87f),{amount:40,capacity:40});
  assert.equal(trace.filter(r=>r.reason==='missing-bound-transaction').length,6);
  assert.equal(context.localFlags&16384n,16384n);assert.equal(context.localFlags&65536n,0n);
  assert.equal(JSON.stringify(completion),before);
 }
});

test('all original residential wealth/density intake bindings use their own sink flags and root',()=>{
 const catalog=json('assets/catalog.json').filter(asset=>asset.category==='r'),sinks={1:{1:'bbaad3d3',2:'bbaad3d0',3:'bbaad3d1'},2:{1:'cda8b190',2:'cda8b193',3:'cda8b192'},3:{1:'a7a63709',2:'a7a6370a',3:'a7a6370b'}},roots={1:'ed171d40',2:'ed171d43',3:'ed171d42'},workers={1:0xc34ce87f,2:0xc34ce87c,3:0xc34ce87d};
 assert.equal(catalog.length,18);assert.equal(Object.keys(completion.sinks).length,9);assert.deepEqual(completion.sink,completion.sinks.bbaad3d0);
 for(const asset of catalog){
  const bindings=completion.assets[asset.id].bindings;assert.equal(bindings.length,1);const binding=bindings[0];assert.equal(binding.sink,sinks[asset.wealth][asset.density]);assert.equal(binding.rule,roots[asset.wealth]);
  const {context}=setup(asset.id,binding),resource=workers[asset.wealth],before=context.local.get(resource);assert.equal(before.amount,0);
  const result=runUnitRuleChain(completion.rules,binding.rule,context);assert.equal(result.trace[0].id,binding.rule);assert.equal(result.trace.at(-1).nextRule,'00000000');
  assert.equal(context.local.get(resource).amount,before.capacity,`${asset.id}: native worker refill`);assert.ok(result.trace.some(row=>row.ok&&row.id===({1:'337a4d2f',2:'337a4d2c',3:'337a4d2d'})[asset.wealth]));
 }
});

test('the original local resource-key property consumes the selected building resource without changing the base rule',()=>{
 const asset='2c59d37e-e5bc6ecd',rule=completion.rules['02065e35'],properties=completion.assets[asset];
 const resolved=specializeResourceProperties(rule,properties.floatProperties,{complete:true,keyProperties:properties.keyProperties,completeKeys:true});
 assert.equal(resolved.scopes.local[0].resource,835924091);
 const {context,events}=setup(asset);context.local.set(835924091,1,1);
 const result=runUnitRule(rule,context);assert.equal(result.ok,true);assert.equal(context.local.get(835924091).amount,0);assert.equal(events.length,1);
 assert.equal(rule.scopes.local[0].resource,3985642625);
});
