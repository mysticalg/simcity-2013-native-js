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
const completionFlags=completion.sink['0a810f29'].reduce((flags,bit,i)=>completion.sink['0a810f2a'][i]?flags|(1n<<BigInt(bit)):flags,0n);
function setup(asset){
 const properties=completion.assets[asset];
 const resources=[...new Set(Object.values(completion.rules).flatMap(r=>[
  ...r.scopes.global.map(op=>op.resource),...r.fromBinOperations.filter(op=>op.sourceScopeIndex===3).map(op=>op.sourceResource),
  ...r.propertyOperations.filter(op=>op.opId===14).flatMap(op=>properties.keyProperties[op.property.toString(16).padStart(8,'0')]?.slice(0,1)??[])
 ]))];
 const events=[];
 return {events,context:{...properties,completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[asset]).bins,global:selectedGlobalBins(globalDefinitions,bootstrap,resources),localFlags:completionFlags,boundTransaction:null,emitEvent:event=>events.push(event)}};
}

test('original construction completion fills declared household capacities and finishes the full unbound continuation path for four installed residential variants',()=>{
 assert.equal(Object.keys(completion.assets).length,4);assert.equal(Object.keys(completion.rules).length,74);
 for(const asset of Object.keys(completion.assets)){
  const {context}=setup(asset);assert.equal(context.local.get(0xc34ce87f).amount,0);
  const before=JSON.stringify(completion),{trace}=runUnitRuleChain(completion.rules,completion.root,context);
  assert.equal(trace.length,33);assert.equal(trace.at(-1).nextRule,'00000000');
  assert.deepEqual(context.local.get(0xc34ce87f),{amount:40,capacity:40});
  assert.equal(trace.filter(r=>r.reason==='missing-bound-transaction').length,6);
  assert.equal(context.localFlags&16384n,16384n);assert.equal(context.localFlags&65536n,0n);
  assert.equal(JSON.stringify(completion),before);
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
