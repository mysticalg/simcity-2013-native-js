import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitRuleControlEligible} from '../src/unit-rule-control-gate.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
test('160 original early control predicates retain unsigned Unit/global mask comparisons before resource work',()=>{
 const fixture=json('tests/fixtures/native-unit-rule-control-gate.json');assert.equal(fixture.cases.length,160);
 for(const {input,allowed}of fixture.cases){
  const raw=Array(36).fill(0);raw[13]=input.absent?0xffffffff:0;
  const rule={raw,localControl:{testMask:input.testMask,testValue:input.testValue},controlTailWords:input.tail};
  assert.equal(nativeUnitRuleControlEligible(rule,input),allowed);
 }
});
test('seven original force-new roots are genuinely gated off by all ten fresh source control states',()=>{
 const definitions=json('assets/rules/regional-population.json'),ids=['8a509bf9','8a509bfa','8a509bfb','ed367dd8','1e3f9b9b','303be658','0a396c31'];
 for(const site of json('assets/rules/city-global-resources.json').sites){
  const globalFlags=json('assets/'+site.file).controlWords;
  for(const id of ids)assert.equal(nativeUnitRuleControlEligible(definitions.rules[id],{localFlags:0n,globalFlags}),false);
 }
 const rule=definitions.rules[ids[0]];assert.equal(nativeUnitRuleControlEligible(rule,{localFlags:0n,globalFlags:[2,0]}),true);
 assert.throws(()=>nativeUnitRuleControlEligible(rule,{localFlags:0n}),/global control words/);
});
