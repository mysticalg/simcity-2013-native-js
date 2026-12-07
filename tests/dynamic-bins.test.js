import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {specializeUnitRule,runUnitRule} from '../src/unit-rules.js';
const {rule}=JSON.parse(readFileSync(new URL('./fixtures/water-dynamic.json',import.meta.url)));
const context=()=>({local:new ResourceBins([[0x2b6a5afe,40,100],[2079986297,0,200]])});
test('installed water production replaces 999999 with the explicit source bin amount',()=>{
 const c=context(),effective=specializeUnitRule(rule,c);
 assert.equal(effective.scopes.local[0].output,40);assert.equal(rule.scopes.local[0].output,999999);
 assert.equal(runUnitRule(rule,c).applied,1);assert.equal(c.local.get(2079986297).amount,40);assert.equal(c.local.get(0x2b6a5afe).amount,40);
 c.local.get(0x2b6a5afe).amount=15;runUnitRule(rule,c);assert.equal(c.local.get(2079986297).amount,55);
 c.local.get(2079986297).amount=195;assert.equal(runUnitRule(rule,c).ok,false);assert.equal(c.local.get(2079986297).amount,195);
});
test('dynamic input and remaining-capacity substitutions preserve the source program',()=>{
 const r=structuredClone(rule);r.fromBinOperations[0].readRemainingCapacity=true;r.fromBinOperations[0].rawSourceFlags=16;
 assert.equal(specializeUnitRule(r,context()).scopes.local[0].output,60);
 r.fromBinOperations[0].writeMode=0;r.fromBinOperations[0].rawTargetFlags=0;
 assert.equal(specializeUnitRule(r,context()).scopes.local[0].input,60);
});
test('unknown dynamic modes and invalid indices fail before any write',()=>{
 for(const change of [r=>{r.fromBinOperations[0].writeMode=5;r.fromBinOperations[0].rawTargetFlags=80},r=>r.fromBinOperations[0].targetOperationIndex=10,r=>delete r.fromBinOperations]){
  const r=structuredClone(rule),c=context();change(r);assert.throws(()=>runUnitRule(r,c));assert.equal(c.local.get(2079986297).amount,0);
 }
});

test('a missing dynamic resource in a known inventory takes the original failure continuation without writes',()=>{
 const r=structuredClone(rule),c=context();r.fromBinOperations[0].sourceResource=123;
 assert.throws(()=>specializeUnitRule(r,c),/Missing dynamic/,'a caller requesting a ready program still needs its source');
 const result=runUnitRule(r,c);assert.equal(result.ok,false);assert.equal(result.reason,'missing-dynamic-bin');assert.equal(result.nextRule,r.onFailRule);assert.equal(c.local.get(2079986297).amount,0);
 assert.throws(()=>runUnitRule(r,{}),/Missing dynamic/,'unknown scope is not an absent resource');
});

test('dynamic resource presence matches eight full original source-read executions while unknown inventories stay explicit',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-dynamic-sources.json',import.meta.url)));
 assert.equal(fixture.routine,'006070c0');assert.equal(fixture.cases.length,8);
 for(const row of fixture.cases){
  const r=structuredClone(rule),scope=row.scope===0?'local':'global';
  r.scopes={local:[],nearby:[],map:[],global:[]};r.scopes[scope]=[{resource:222,input:0,output:999999}];
  r.fromBinOperations=[{sourceScopeIndex:row.scope,readRemainingCapacity:false,targetScopeIndex:row.scope,writeMode:2,targetOperationIndex:0,sourceResource:111,rawSourceFlags:row.scope,rawTargetFlags:0x20|row.scope}];
  const bins=new ResourceBins([[222,0,20]]),context={};if(row.presence!=='missing-scope')context[scope]=bins;
  if(row.presence==='present')bins.set(111,row.amount,10);
  if(row.presence==='missing-scope'){assert.equal(row.ready,false);assert.throws(()=>runUnitRule(r,context),/Missing dynamic/);continue;}
  const result=runUnitRule(r,context);assert.equal(result.ok,row.ready);
  assert.equal(bins.get(222).amount,row.output);assert.equal(row.output,row.presence==='present'?row.amount:0);
 }
});
