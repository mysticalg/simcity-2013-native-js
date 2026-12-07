import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {runUnitRule} from '../src/unit-rules.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unbound-rules.json',import.meta.url)));

test('construction forwarding and agent gates take the same absent-transaction branches as 21 full original eligibility executions',()=>{
 assert.equal(fixture.routine,'006201e0');assert.equal(fixture.cases.length,21);
 for(const row of fixture.cases){
  const rule=fixture.rules[row.rule],local=new ResourceBins([[123,4,10]]),context={local,boundTransaction:null};
  const result=runUnitRule(rule,context);
  assert.equal(result.ok,row.eligible);assert.equal(result.applied,0);assert.equal(result.nextRule,rule.onFailRule);
  assert.deepEqual(local.get(123),{amount:4,capacity:10});assert.equal(local.bins.size,1);
 }
});

test('unknown or present transaction bindings cannot be treated as absence',()=>{
 for(const rule of Object.values(fixture.rules))for(const extra of[{}, {boundTransaction:0}, {boundTransaction:{id:0}}, {boundTransaction:undefined}]){
  const local=new ResourceBins([[123,4,10]]);
  assert.throws(()=>runUnitRule(rule,{local,...extra}));assert.equal(local.get(123).amount,4);
 }
});

test('an unbound transaction cannot erase other unsupported actions or invent an agent inventory',()=>{
 const rule=fixture.rules.a4376674;
 for(const change of[r=>r.raw[1]|=0x10000,r=>r.raw[17]=1,r=>r.raw[14]=1,r=>r.maxApply=5]){
  const bad=structuredClone(rule);change(bad);assert.throws(()=>runUnitRule(bad,{boundTransaction:null}));
 }
 const agent=structuredClone(fixture.rules.ac5e3272);agent.scopes.nearby[0].input=0;
 assert.throws(()=>runUnitRule(agent,{boundTransaction:null}),/transaction inventory/);
});
