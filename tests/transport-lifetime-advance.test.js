import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAdvanceTransportLifetime} from '../src/transport-lifetime-advance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transport-lifetime-advance.json',import.meta.url)));
test('transport lifetime plans match complete native routine, RNG, candidates and terminal requests',()=>{
 assert.ok(fixture.cases.length>=150);
 for(const row of fixture.cases){const common=structuredClone(row.initial),randomState={word:row.seed},queries=[],calls=[];
  const result=nativeAdvanceTransportLifetime(7,common,{ruleForTransaction:id=>{assert.equal(id,7);return{transports:row.transports};},sinkIndex:key=>{queries.push(key);return row.mapping[key]??-1;},randomState,complete:id=>{assert.equal(id,7);calls.push('complete');},fail:id=>{assert.equal(id,7);calls.push('fail');}});
  assert.equal(result,row.result);assert.deepEqual(common,row.common);assert.equal(randomState.word,row.randomWord);assert.deepEqual(queries,row.queries);assert.deepEqual(calls,row.calls);
 }
});
