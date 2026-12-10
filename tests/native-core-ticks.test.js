import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAdvanceCoreTicks} from '../src/native-core-ticks.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-ticks.json',import.meta.url)));
test('integer core tick phase order, wrap, counts and journal match72whole original batches',()=>{
 assert.equal(fixture.routine,'005e5710');assert.equal(fixture.cases.length,72);
 for(const{input:r,expected}of fixture.cases){
  const calls=[],writes=[],state={word17a0:r.tick,word1904:r.last,word17b0:17,remainder:r.remainder,stream:{write(bytes){writes.push(Buffer.from(bytes).toString('hex'));return true;}}},providers={};
  for(const method of['prepare','beforeLastTick','advancePeriods','phase5dcc40','phase5dcf80','phase5dea60','phase5dd340','processBudget','finishFrame'])providers[method]=(...args)=>{
   calls.push([method,state.word17a0,...args]);if(method==='phase5dcc40')state.word17b0=99;
   return method==='prepare'?r.prepare:method.startsWith('phase')?r.phases[['phase5dcc40','phase5dcf80','phase5dea60','phase5dd340'].indexOf(method)]:undefined;
  };
  assert.equal(nativeAdvanceCoreTicks(state,r.ticks,providers),r.ticks);
  assert.deepEqual({calls,writes,word17a0:state.word17a0,word1904:state.word1904,word17b0:state.word17b0,count1890:state.count1890},expected);
 }
});
test('core stepping refuses a missing phase before changing state',()=>{
 const state={word17a0:4,word1904:3,word17b0:17,remainder:0,stream:{write(){throw Error('No journal expected');}}},before={...state};
 assert.throws(()=>nativeAdvanceCoreTicks(state,1,{}),/phase consumer/);assert.deepEqual(state,before);
});
