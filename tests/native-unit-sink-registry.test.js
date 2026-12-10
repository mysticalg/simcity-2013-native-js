import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeUnitSinkRegistry} from '../src/native-unit-sink-registry.js';
import {initializeResourceBins} from '../src/resource-init.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const catalogue=json('assets/rules/unit-sink-bindings.json'),resources={...json('assets/rules/resource-init.json').assets,...json('assets/rules/regional-population.json').resourceDefinitions.assets};
const resourceIds=[...new Set([...catalogue.referencedIds.resources,...Object.values(resources).flatMap(asset=>asset.layers.flatMap(layer=>layer.declarations.map(bin=>bin.resource)))])].sort((a,b)=>b-a);
const settings={referenceIds:resourceIds,ruleIds:[...catalogue.referencedIds.rules].reverse()};

test('all actual Unit definitions build bound sink tables through shared original identity registries and initialized declaration bins',()=>{
 const registry=new NativeUnitSinkRegistry(catalogue,settings);
 let count=0;
 for(const[asset,declarations]of Object.entries(resources)){
  const local=initializeResourceBins(declarations).bins,bins=[...local.bins].map(([id,bin])=>({resourceIndex:registry.resourceIndex(id),...bin}));
  const bindings=registry.bindingsFor(asset,bins),source=catalogue.assets[asset].bindings;
  assert.equal(bindings.length,source.length);
  for(let index=0;index<bindings.length;index++){
   const binding=bindings[index],raw=source[index];assert.equal(registry.sinks[binding.sinkIndex].identity,raw.sinkId);
   assert.equal(binding.actionRuleIndex,raw.ruleId===null?-1:registry.ruleIndex(raw.ruleId));
   const resource=raw.resourceId===null?registry.sinks[binding.sinkIndex].raw2c:registry.resourceIndex(raw.resourceId);
   assert.equal(binding.resourceBinIndex,resource<0?-1:bins.findIndex(bin=>bin.resourceIndex===resource));
   for(const check of binding.amountTests)assert.ok(check.amount===0||check.amount===bins[check.binIndex].capacity);
   count++;
  }
 }
 assert.equal(count,10184);
});

test('saved ordinal ownership is stable and missing original rule/resource coverage fails explicitly',()=>{
 const registry=new NativeUnitSinkRegistry(catalogue,settings);
 assert.deepEqual(new NativeUnitSinkRegistry(catalogue,{...settings,saved:structuredClone(registry.mapping)}).mapping,registry.mapping);
 assert.throws(()=>new NativeUnitSinkRegistry(catalogue,{...settings,ruleIds:settings.ruleIds.slice(1)}),/bound action rule is missing/);
 assert.throws(()=>new NativeUnitSinkRegistry(catalogue,{...settings,referenceIds:[]}),/referenced sink resource is missing/);
 assert.throws(()=>new NativeUnitSinkRegistry(catalogue,{...settings,saved:{...registry.mapping,scheme:'different'}}),/identity mapping differs/);
});
