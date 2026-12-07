import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {specializeResourceProperties} from '../src/resource-properties.js';
import {ResourceBins,countBinRule} from '../src/bin-rules.js';
import {runUnitRule} from '../src/unit-rules.js';
const rule=JSON.parse(readFileSync(new URL('./fixtures/worker-minimum-rule.json',import.meta.url)));
const water=JSON.parse(readFileSync(new URL('../assets/rules/water.json',import.meta.url)));
test('original worker minimum property changes both operands into a threshold without consuming workers',()=>{
 const specialized=specializeResourceProperties(rule,{'0a7917c8':5});
 assert.deepEqual(specialized.scopes.local,[{resource:0x1fd156b6,input:5,output:5}]);
 const check={operations:specialized.scopes.local,minApply:1,maxApply:1};
 assert.equal(countBinRule(check,new ResourceBins([[0x1fd156b6,4,20]])).count,0);
 assert.equal(countBinRule(check,new ResourceBins([[0x1fd156b6,5,20]])).count,1);
 assert.equal(rule.scopes.local[0].input,0);
 assert.throws(()=>runUnitRule(rule,{floatProperties:{'0a7917c8':5},localFlags:540672n,local:new ResourceBins([[0x1fd156b6,5,20]])}),/Missing native unit event receiver/,'the native alert event receiver is required');
});
test('known-complete missing Float state preserves the native base operand; incomplete state cannot pretend absence',()=>{
 const source=water.rules['59f74513'];
 assert.throws(()=>specializeResourceProperties(source,{}),/Incomplete/);
 const same=specializeResourceProperties(source,{}, {complete:true});
 assert.deepEqual(same.scopes,source.scopes);assert.equal(same.propertyOperations.length,0);
 assert.throws(()=>specializeResourceProperties(source,water.floatProperties),/fractional/);
});
test('resource specialization rejects unknown modes and slots before changing the source or bins',()=>{
 for(const change of [r=>r.propertyOperations[0].opId=11,r=>r.propertyOperations[0].data8=3,r=>r.propertyOperations[0].data16=99]){
  const bad=structuredClone(rule);change(bad);assert.throws(()=>specializeResourceProperties(bad,{'0a7917c8':5}));
 }
 assert.equal(rule.scopes.local[0].output,0);
});
test('the original nearby checkout output instruction changes only its selected operand',()=>{
 const checkout=JSON.parse(readFileSync(new URL('./fixtures/retail-checkout-rule.json',import.meta.url)));
 const output=checkout.propertyOperations.find(op=>op.opId===8&&op.data8===1);
 assert.equal(output.property,0x0e854247);assert.equal(output.data16,1);
 // Isolate this one decoded instruction. The complete checkout needs other modes.
 const single=structuredClone(checkout);single.propertyOperations=[output];
 const resolved=specializeResourceProperties(single,{'0e854247':3});
 assert.equal(resolved.scopes.nearby[1].output,3);assert.equal(resolved.scopes.nearby[1].input,checkout.scopes.nearby[1].input);
 assert.deepEqual(resolved.scopes.nearby[0],checkout.scopes.nearby[0]);
 assert.deepEqual(resolved.scopes.local,checkout.scopes.local);
 assert.throws(()=>specializeResourceProperties(checkout,{}, {complete:true}),/Unsupported/);
});

test('local/global resource keys match 24 full original typed-property specializations',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-resource-keys.json',import.meta.url)));
 assert.equal(fixture.routine,'00601180');assert.equal(fixture.cases.length,24);
 for(const row of fixture.cases){
  const source={scopes:{local:[{resource:111,input:2,output:3}],global:[{resource:222,input:4,output:5}]},propertyOperations:[{property:0x0d02da46,multiplier:1,addend:0,data32:0,data16:0,data8:0,opId:row.selector}]};
  const keys=row.present&&row.propertyType===32?{'0d02da46':[row.identity,0,0]}:{};
  const result=specializeResourceProperties(source,{}, {complete:true,keyProperties:keys,completeKeys:true});
  assert.equal(result.scopes.local[0].resource,row.local);assert.equal(result.scopes.global[0].resource,row.globalResource);
  assert.equal(result.scopes.local[0].input,2);assert.equal(result.scopes.global[0].output,5);
  assert.equal(source.scopes.local[0].resource,111);
 }
});
