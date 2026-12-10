import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeTransportHandlerFrame}from'../src/transport-handler-frame.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-transport-handler-frame.json'));
test('common pending admission/frame order matches64 whole native83e5a0 executions and uses transaction+10',()=>{
 assert.equal(fixture.cases.length,64);
 for(const row of fixture.cases){const state={active:row.pending.slice(),registryRevision:row.registryRevision,maskRefreshPending:row.maskRefreshPending},trace=[];let mutated=false;
  nativeTransportHandlerFrame(state,row.delta,{privateSourcesDirty:()=>row.privateDirty,refreshPrivateSources:()=>trace.push(['refreshPrivateSources']),transactionUnitIndex:(id,offset)=>{assert.equal(offset,16);return row.units[id];},admit:(id,unit)=>{trace.push(['admit',id,unit]);if(row.mutate&&!mutated){mutated=true;state.active[1]=-1;state.active.push(7);}},routeRegistryRevision:()=>row.nextRegistryRevision,refreshRouteContexts:()=>trace.push(['refreshRouteContexts']),refreshMasks:()=>trace.push(['refreshMasks']),processContextChanges:()=>trace.push(['processContextChanges']),move:delta=>trace.push(['move',delta]),afterMove:()=>trace.push(['afterMove'])});
  assert.deepEqual(trace,row.trace);assert.equal(state.active.length,row.pendingCount);
 }
});
test('missing genuine admission or source resolution cannot clear the pending vector',()=>{
 const state={active:[0],registryRevision:0,maskRefreshPending:false};assert.throws(()=>nativeTransportHandlerFrame(state,1,{}));assert.deepEqual(state.active,[0]);
});
