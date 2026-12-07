import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeStartTransportHandler} from '../src/transport-handler-start.js';
import {nativeInitializeCarCommonAgent,nativeResetCommonAgent} from '../src/car-common-initialization.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-destination-initialization.json',import.meta.url)));
const transports=fixture.cases[0].transports,rule={raw:Array.from({length:36},(_,i)=>i===33?transports.length:0),transports};
const defaults={position:[-9,-9,-9],direction:[0,0,1]};
test('common initialization, native reset/removal request and active append match 90 complete original handler startups',()=>{
 assert.equal(fixture.handlerRoutine,'0083ffd0');assert.equal(fixture.commonReset,'0089e7e0');assert.equal(fixture.handlerCases.length,90);
 for(const row of fixture.handlerCases){
  const id=row.id;
  const common={lifetime:15,start:row.mode==='cached'?1:0,end:row.mode==='cached'?2:0,candidates:row.mode==='cached'?[91,92]:[],sinkIndex:row.mode==='cached'?3:-1,entryIndex:-1,queueIdentity:-1,position:[-9,-9,-9],direction:[0,0,1],maxSpeed:1,elapsed:5};
  const state={records:new Map([[id,common]]),initialized:[],active:[]},transaction={id,entryIndex:row.entry,position:[11,22,33]},queries=[],prepared=[],removalQueue=[];
  const mapping=new Map(transports.map((r,i)=>[r.sink,i]));
  const options={rule,definitionForEntry:()=>({maxSpeed:row.speed,speedVariance:row.variance}),sinkIndex:key=>{queries.push(key);return row.mode==='none'?-1:mapping.get(key)??-1;},transactionReference:()=>row.stamp&1?null:{slot:id,stamp:row.stamp},resolveTransactionReference:ref=>ref?id:-1};
  const result=nativeStartTransportHandler(state,id,transaction,{initializeCommon:(key,tx)=>nativeInitializeCarCommonAgent(state,key,tx,options),resetCommon:key=>nativeResetCommonAgent(state,key,defaults),requestRemoval:key=>removalQueue.push([2,key,row.stamp,0xffffffff,0xffffffff,0]),prepare:key=>prepared.push(key)});
  assert.deepEqual({...common,initialized:state.initialized,queries,prepared,active:state.active,removalQueue},row.expected);
  assert.equal(result.started,prepared.length>0);
 }
});

test('reset swaps the last initialized entry into the first matching slot and retains record identity',()=>{
 const common={},state={records:new Map([[7,common]]),initialized:[2,7,3,7,5]};
 assert.equal(nativeResetCommonAgent(state,7,defaults),common);assert.deepEqual(state.initialized,[2,5,3,7]);assert.equal(common.sinkIndex,-1);
 const before=structuredClone(common);assert.throws(()=>nativeResetCommonAgent(state,7,{}),/fallback vectors/);assert.deepEqual(common,before);
});
