import test from 'node:test';
import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';
import{nativeRulePropertyAmount,specializeRuleApplicationLimits}from'../src/rule-application-limits.js';
import{specializeUnitRule,runUnitRule}from'../src/unit-rules.js';
import{ResourceBins}from'../src/bin-rules.js';
const json=path=>JSON.parse(readFileSync(path)),fixture=json('tests/fixtures/native-rule-property-limits.json');
test('application-limit specialization matches 456 complete current-executable runs including rounding and absent/wrong-type properties',()=>{
 assert.equal(fixture.routine,'00601180');assert.equal(fixture.cases.length,456);
 for(const row of fixture.cases){
  const raw=Array(36).fill(0);raw[15]=row.baseMin;raw[16]=row.baseMax;
  const rule={raw,minApply:row.baseMin,maxApply:row.baseMax,propertyOperations:[{opId:row.selector,property:0x0e33502e,multiplier:row.multiplier,addend:row.addend,data32:0,data16:0,data8:0}]};
  const properties=row.present&&row.propertyType===13?{'0e33502e':row.value}:{};
  const result=specializeRuleApplicationLimits(rule,properties,{complete:true});
  assert.equal(result.minApply,row.expectedMin);assert.equal(result.maxApply,row.expectedMax);assert.equal(result.raw[15],row.expectedMin);assert.equal(result.raw[16],row.expectedMax);
  assert.equal(rule.maxApply,row.baseMax);assert.equal(result.propertyOperations.length,0);
 }
 assert.equal(nativeRulePropertyAmount(6,.25,0),2);assert.equal(nativeRulePropertyAmount(10,.25,0),2);assert.equal(nativeRulePropertyAmount(14,.25,0),4);
});
test('intact native worker departure programs receive their actual residential property maximum and retain all unsatisfied actions',()=>{
 const rules=json('assets/rules/commuters.json').rules;
 for(const [id,expected]of [['751b1a2c',10],['751b1a2d',20]]){
  const source=rules[id],before=structuredClone(source),resolved=specializeUnitRule(source,{floatProperties:{'0e33502e':40}});
  assert.equal(source.propertyOperations[0].opId,6);assert.equal(resolved.maxApply,expected);assert.equal(resolved.raw[16],expected);
  assert.deepEqual(resolved.transports,source.transports);assert.deepEqual(resolved.agentTests,source.agentTests);assert.deepEqual(resolved.successEvents,source.successEvents);assert.equal(resolved.raw[1],source.raw[1]);
  const local=new ResourceBins([[0xc34ce87f,40,40]]),snapshot=structuredClone([...local.bins]);
  assert.throws(()=>runUnitRule(source,{local,floatProperties:{'0e33502e':40}}),/Unsupported/);assert.deepEqual([...local.bins],snapshot);assert.deepEqual(source,before);
 }
});
test('incomplete property state and unsupported metadata fail before applying or mutating a rule',()=>{
 const rule=json('assets/rules/commuters.json').rules['751b1a2c'],before=structuredClone(rule);
 assert.throws(()=>specializeRuleApplicationLimits(rule,{}),/Incomplete/);
 const absent=specializeRuleApplicationLimits(rule,{}, {complete:true});assert.equal(absent.maxApply,rule.maxApply);
 const bad=structuredClone(rule);bad.propertyOperations[0].data16=1;assert.throws(()=>specializeRuleApplicationLimits(bad,{'0e33502e':40}),/metadata/);
 for(const value of [NaN,Infinity,-1])assert.throws(()=>nativeRulePropertyAmount(value,1,0),/Invalid|negative/);
 assert.deepEqual(rule,before);
});
