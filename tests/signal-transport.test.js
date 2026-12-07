import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeSignalTransport,nativeUpdateSignalTransport,nativeRegisterSignalReceiver,nativeUnregisterSignalReceiver} from '../src/signal-transport.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-signal-transport.json',import.meta.url)));
function environment(input){
 const calls=[],state={records:new Map(input.commons.map((row,id)=>[id,structuredClone(row)])),active:[0,1],delivered:0,advanced:0};
 const providers={initializeCommon:id=>calls.push(['initializeCommon',id]),sourceReceivers:transaction=>input.sources[transaction.id].receivers,sink:id=>{calls.push(['sink',id]);return input.sinks[id];},transaction:id=>{calls.push(['transaction',id]);return{id};},sourceUnit:transaction=>{calls.push(['sourceUnit',transaction.id]);const row=input.sources[transaction.id];return row.exists?row:null;},canDeliver:(...args)=>{calls.push(['canDeliver',...args]);return input.allowed;},deliver:(...args)=>calls.push(['deliver',...args]),advanceDestination:(id,common)=>{calls.push(['advanceDestination',id]);common.lifetime=input.advanceLifetime;}};
 const snapshot=()=>({commons:[...state.records.values()].map(({sinkIndex,lifetime,elapsed})=>({sinkIndex,lifetime,elapsed})),delivered:state.delivered,advanced:state.advanced,calls});return{state,providers,snapshot};
}
test('whole Signal initialization and update match 320 unchanged native routine executions',()=>{
 assert.equal(fixture.cases.length,160);
 for(const row of fixture.cases){
  const start=environment(row.input);nativeInitializeSignalTransport(start.state,0,{id:0},start.providers);assert.deepEqual(start.snapshot(),row.initialization);
  const update=environment(row.input);nativeUpdateSignalTransport(update.state,row.input.delta,update.providers);assert.deepEqual(update.snapshot(),row.update);
 }
});
test('Signal receiver removal uses swap-with-last and removes every duplicate',()=>{
 const registry=new Map();for(const id of[2,5,2,7,8])nativeRegisterSignalReceiver(registry,'00000008:00000003',id);
 nativeUnregisterSignalReceiver(registry,'00000008:00000003',2);assert.deepEqual(registry.get('00000008:00000003'),[8,5,7]);
});
