import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitRuleClockStorage,nativeInitializeUnitRuleClock} from '../src/unit-rule-clock.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/native-unit-rule-clock.json',import.meta.url)));
test('rule-clock constructor and240 whole initializations match original instructions and real core lookups',()=>{
 assert.deepEqual(nativeUnitRuleClockStorage(),reference.constructor);assert.equal(reference.cases.length,240);
 for(const row of reference.cases){const state=row.initial.slice(),queries=[];
  nativeInitializeUnitRuleClock(state,row.schedule,{createdTick:row.createdTick,getTick:()=>{queries.push(['tick']);return row.tick;},resolvePeriod:key=>{queries.push(['period',key]);return row.registry.indexOf(key);}});
  assert.deepEqual(state,row.result);assert.deepEqual(queries,row.queries);
 }
});
test('actual worker registration uses its creation tick phase and preserves a waiting trigger clock',()=>{
 const commuters=JSON.parse(readFileSync(new URL('../assets/rules/commuters.json',import.meta.url))),schedule=commuters.rules['07a49947'].schedule,storage=nativeUnitRuleClockStorage();
 nativeInitializeUnitRuleClock(storage,schedule,{createdTick:60,getTick:()=>60,resolvePeriod:()=>{throw Error('Worker has no clock-key query');}});assert.equal(storage[0],31);
 const fresh=nativeUnitRuleClockStorage();nativeInitializeUnitRuleClock(fresh,schedule,{createdTick:0,getTick:()=>0,resolvePeriod:()=>-1});assert.equal(fresh[0],1);
 assert.equal(fresh[5],-1082130432,'Original Float(-1) clock word must remain intact');
});
