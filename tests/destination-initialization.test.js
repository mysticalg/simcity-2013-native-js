import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeDestinationSelection,NATIVE_UNLIMITED_TRANSPORT_LIFETIME} from '../src/destination-initialization.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-destination-initialization.json',import.meta.url)));
const rule=transports=>({raw:Array.from({length:36},(_,i)=>i===33?transports.length:0),transports});

test('initial sink groups, lifetime intervals and independent RNG state match 54 complete original executions',()=>{
 assert.equal(fixture.routine,'00c27910');assert.equal(fixture.randomStateAddress,'01037954');assert.equal(fixture.cases.length,54);
 for(const row of fixture.cases){
  const queries=[],randomState={word:row.seed},source=rule(row.transports),before=structuredClone(source);
  const result=nativeInitializeDestinationSelection(source,{randomState,sinkIndex:id=>{queries.push(id);return row.mapping[id]??-1;}});
  assert.deepEqual({...result,randomWord:randomState.word,queries},row.expected);assert.deepEqual(source,before);
 }
});

test('all-negative worker alternatives require no invented seed and retain registry ordering and duplicate aliases',()=>{
 const source=fixture.cases[0],queries=[];
 const result=nativeInitializeDestinationSelection(rule(source.transports),{sinkIndex:id=>{queries.push(id);return 3;}});
 assert.deepEqual(result,{lifetime:NATIVE_UNLIMITED_TRANSPORT_LIFETIME,start:0,end:4,candidates:[3,3,3,3]});assert.deepEqual(queries,source.transports.map(r=>r.sink));
 const none=nativeInitializeDestinationSelection(rule(source.transports),{sinkIndex:()=>-1});assert.deepEqual(none.candidates,[]);
});

test('the next nonnegative boundary supplies the initial lifetime; the first row does not',()=>{
 const source=rule([{sink:1,life:[1000,2000]},{sink:2,life:[0,0]}]),state={word:1};
 assert.equal(nativeInitializeDestinationSelection(source,{sinkIndex:()=>0,randomState:state}).lifetime,0);assert.notEqual(state.word,1);
});

test('unknown registry state, absent initialized random state and invalid tables cannot create a destination',()=>{
 assert.throws(()=>nativeInitializeDestinationSelection(rule([]),{sinkIndex:()=>0}),/nonempty/);
 assert.throws(()=>nativeInitializeDestinationSelection(rule([{sink:1,life:[-1,-1]}]),{sinkIndex:()=>undefined}),/registered/);
 const source=rule([{sink:1,life:[-1,-1]},{sink:2,life:[0,1]}]);
 assert.throws(()=>nativeInitializeDestinationSelection(source,{sinkIndex:()=>0}),/random state/);
 assert.throws(()=>nativeInitializeDestinationSelection(source,{sinkIndex:()=>0,randomState:{word:0}}),/initialization/);
});
