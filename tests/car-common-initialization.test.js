import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeCarCommonAgent} from '../src/car-common-initialization.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-destination-initialization.json',import.meta.url)));
const transports=fixture.cases[0].transports,rule={raw:Array.from({length:36},(_,i)=>i===33?transports.length:0),transports};
function setup(row){
 const id=row.id;
 const common={lifetime:15,start:row.mode==='cached'?1:0,end:row.mode==='cached'?2:0,candidates:row.mode==='cached'?[91,92]:[],sinkIndex:row.mode==='cached'?3:-1,entryIndex:-1,queueIdentity:-1,position:[-9,-9,-9],direction:[0,0,1],maxSpeed:1,elapsed:5};
 const queries=[],state={records:new Map([[id,common]]),initialized:[]},transaction={id,entryIndex:row.entry,position:[11,22,33]};
 const mapping=new Map(transports.map((r,i)=>[r.sink,i]));
 const providers={rule,definitionForEntry:()=>({maxSpeed:row.speed,speedVariance:row.variance}),sinkIndex:key=>{queries.push(key);return row.mode==='none'?-1:mapping.get(key)??-1;},transactionReference:()=>row.stamp&1?null:{slot:id,stamp:row.stamp},resolveTransactionReference:ref=>ref?id:-1};
 return{common,queries,state,transaction,providers};
}

test('car common startup matches 90 full original initializations with real reference validation, speed hash and false age predicate',()=>{
 assert.equal(fixture.commonRoutine,'0089ec70');assert.equal(fixture.carAgePredicate,'00b58a20');assert.equal(fixture.commonCases.length,90);
 for(const row of fixture.commonCases){
  const input=setup(row),result=nativeInitializeCarCommonAgent(input.state,row.id,input.transaction,input.providers);
  assert.equal(result,input.common);assert.deepEqual({...result,initialized:input.state.initialized,queries:input.queries},row.expected);
 }
});

test('unknown car allocation or definition cannot silently supply a default car speed or source position',()=>{
 const row=fixture.commonCases.find(r=>r.mode==='all'&&r.entry===0),input=setup(row);
 assert.throws(()=>nativeInitializeCarCommonAgent({...input.state,records:new Map()},row.id,input.transaction,input.providers),/allocated/);
 assert.deepEqual(input.state.initialized,[]);
 delete input.transaction.position;
 assert.throws(()=>nativeInitializeCarCommonAgent(input.state,row.id,input.transaction,input.providers),/source position/);
 assert.equal(input.common.maxSpeed,1);assert.deepEqual(input.common.position,[-9,-9,-9]);
});

test('no registered initial sinks returns before definition/reference lookups without removing the carried transaction',()=>{
 const input=setup({...fixture.commonCases[0],mode:'none'});input.providers.definitionForEntry=()=>{throw Error('must not resolve a definition');};input.providers.transactionReference=()=>{throw Error('must not resolve a reference');};
 const result=nativeInitializeCarCommonAgent(input.state,input.transaction.id,input.transaction,input.providers);
 assert.equal(result.sinkIndex,-1);assert.equal(result.entryIndex,-1);assert.deepEqual(input.state.initialized,[input.transaction.id]);
});
