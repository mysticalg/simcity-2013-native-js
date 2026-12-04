import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {transportDestinationGroups,transportDepartureAdmission}from '../src/transport-plans.js';
const source=JSON.parse(readFileSync('assets/rules/transport-plans-source.json'));
const fnv=name=>{let h=0x811c9dc5;for(const c of name.toLowerCase()){h=Math.imul(h,0x01000193)>>>0;h^=c.charCodeAt(0)}return h>>>0};

test('independent literal sendTo/or scripts preserve their exact compiled candidate identity and order',()=>{
 assert.equal(source.literalMatches.length,2);
 for(const match of source.literalMatches){
  assert.equal(match.rule.raw[0],fnv(match.name));
  assert.deepEqual(match.rule.transports.map(row=>row.sink),match.sinkNames.map(fnv));
  const groups=transportDestinationGroups(match.rule);assert.equal(groups.length,1);
  assert.deepEqual(groups[0].candidates.map(row=>row.sink),match.sinkNames.map(fnv));
  assert.match(match.source.sha256,/^[0-9a-f]{64}$/);assert.match(match.compiledSource.sha256,/^[0-9a-f]{64}$/);assert.ok(match.sourceLine>0);
 }
});
test('original bus launch, redirect and garage-return tables retain alternatives and duplicate slots',()=>{
 const bus=transportDestinationGroups(source.rules['4c1b0c89']);assert.equal(bus.length,1);
 assert.deepEqual(bus[0].candidates.map(row=>row.sink),[0xf5830efb,0xb2fc5bff,0x377aa3b3,0x9ddb15a8]);
 const redirect=transportDestinationGroups(source.rules['03d4180a']);assert.equal(redirect.length,1);assert.equal(redirect[0].candidates.length,6);
 assert.equal(redirect[0].candidates[0].sink,redirect[0].candidates[3].sink);assert.notEqual(redirect[0].candidates[0].index,redirect[0].candidates[3].index);
 assert.deepEqual(transportDestinationGroups(source.rules.ed032509)[0].candidates.map(row=>row.sink),[0x9ddb15a8,0x9584ae26]);
});
test('original commuter timeout starts a second group instead of flattening it into initial alternatives',()=>{
 for(const id of ['978b279d','978b279e','978b279f']){
  const groups=transportDestinationGroups(source.rules[id]);assert.equal(groups.length,2);
  assert.equal(groups[0].candidates.length,4);assert.equal(groups[1].candidates.length,2);
  assert.equal(groups[1].start,4);assert.deepEqual(groups[1].life,[30,30]);
  assert.equal(groups[0].candidates[2].sink,groups[1].candidates[0].sink);
 }
});
test('the departure gate requires capacity in a declared pool without choosing or reserving a destination',()=>{
 const rule=source.rules['4c1b0c89'],pools=new Map(),before=structuredClone(rule);
 assert.equal(transportDepartureAdmission(rule,pools).allowed,false);
 pools.set(0x12345678,{totalSinkCapacity:100});assert.equal(transportDepartureAdmission(rule,pools).allowed,false);
 const pool={totalSinkCapacity:3};pools.set(0x9ddb15a8,pool);
 const admitted=transportDepartureAdmission(rule,pools);assert.equal(admitted.allowed,true);
 assert.deepEqual(admitted.candidates.map(row=>row.capacity),[0,0,0,3]);assert.equal(pool.totalSinkCapacity,3);
 admitted.groups[0].candidates[0].sink=1;assert.deepEqual(rule,before);
 pool.totalSinkCapacity=0;assert.equal(transportDepartureAdmission(rule,pools).allowed,false);
});
test('the capacity gate considers a declared fallback pool as well as the first candidate group',()=>{
 const rule=source.timedSwitch.rule,onlyFallback=rule.transports[2].sink;
 assert.equal(transportDestinationGroups(rule)[0].candidates.length,1);
 assert.ok(!transportDestinationGroups(rule)[0].candidates.some(row=>row.sink===onlyFallback));
 const result=transportDepartureAdmission(rule,new Map([[onlyFallback,{totalSinkCapacity:2}]]));
 assert.equal(result.allowed,true);assert.equal(result.candidates.filter(row=>row.capacity===2).length,1);
});
test('unresolved pool state, malformed tables and unsupported lifetime encodings cannot grant departure',()=>{
 const rule=source.rules['4c1b0c89'];assert.throws(()=>transportDepartureAdmission(rule),/Missing explicit/);
 for(const capacity of [-1,.5,NaN,0x80000000])assert.throws(()=>transportDepartureAdmission(rule,new Map([[rule.transports[0].sink,{totalSinkCapacity:capacity}]])),/capacity/);
 const bad=structuredClone(rule);bad.raw[33]--;assert.throws(()=>transportDestinationGroups(bad),/table/);
 for(const life of [[-2,-2],[-1,3],[10,2],[NaN,1]]){const bad=structuredClone(rule);bad.transports[0].life=life;assert.throws(()=>transportDestinationGroups(bad),/lifetime|candidate/);}
});
