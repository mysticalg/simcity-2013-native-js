import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAdmitQueuedCar,nativeFallbackCarRoadAdmission} from '../src/car-road-admission.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-road-admission.json',import.meta.url)));

function run(row){
 const input=row.input,calls=[],state={activeCount:input.activeCount??0,limit2ac:input.limit2ac??10,limit2b0:input.limit2b0??10,entries:[{count:input.entryCount??0,ids:[]}]};
 const common={entryIndex:input.entryIndex??0,sinkIndex:3,queueIdentity:3},actor={flags:input.flags??0};
 const record=[0x3e800000,0x3e800000,0,0,input.queueMatch===false?3:2];
 const providers={
  prepareActor:(id,target)=>calls.push(['prepare',id,target]),
  retireOverBudget:id=>{calls.push(['retire',id]);return input.retire;},
  resolveSourceAttachment:(record,id)=>{assert.equal(record,common);calls.push(['attachment',id]);},
  sourceSupportsSink:(unit,sink,flag)=>{calls.push(['supports',unit,sink,flag]);return input.supports;},
  alternateAdmissionAllowed:(id,sink)=>{calls.push(['alternate',id,sink]);return input.alternate;},
  prepareSpawnPose:id=>{calls.push(['spawn',id]);return input.spawn;},
  fallbackAdmission:(id,spawn)=>{calls.push(['fallback',id,spawn]);return input.fallback;},
  attachToSource:(...args)=>{calls.push(['attach',...args]);return input.attach;},
  getActor:id=>{calls.push(['actor',id]);return actor;},
  queueRecords:(path,direction)=>{assert.deepEqual([path,direction],[1,1]);return [record];},
  commitEntryPose:(car,record,id,marker,path,direction)=>{assert.equal(car,actor);assert.equal(record,common);calls.push(['pose',id,marker,path,direction]);},
  requestRemoval:id=>calls.push(['remove',id]),
 };
 const result=nativeAdmitQueuedCar(state,common,2,input.sourceUnit,providers);
 return {result,calls,state,common,actor,providers};
}

test('queued-car budget, spawn/source/fallback admission, failed removal and counting match 78 complete original executions',()=>{
 assert.equal(fixture.cases.length,78);
 for(const [index,row]of fixture.cases.entries()){
  const before=structuredClone(row),{calls,state,common,actor}=run(row);
  assert.deepEqual({calls,activeCount:state.activeCount,entryCount:state.entries[0].count,ids:state.entries[0].ids,flags:actor.flags,sinkIndex:common.sinkIndex},
   Object.fromEntries(Object.entries(row.expected).filter(([key])=>key!=='result')),`native admission ${index}`);
  assert.deepEqual(row,before);
 }
});

test('fallback sink ordering and unconditional road-admission attempt match 20 complete original executions',()=>{
 assert.equal(fixture.fallbackCases.length,20);
 for(const row of fixture.fallbackCases){
  const input=row.input,calls=[],common={sinkIndex:input.sinkIndex,candidates:input.candidates};
  const result=nativeFallbackCarRoadAdmission(common,2,input.spawn,{
   contextForSink:(sink,flag)=>{calls.push(['context',sink,flag]);return {capacity30:input.capacities[sink]};},
   updateSinkVisual:(record,id)=>{assert.equal(record,common);calls.push(['visual',record.sinkIndex,id]);},
   admitToRoad:(id,spawn)=>{calls.push(['road',id,spawn]);return input.admit;},
  });
  assert.deepEqual(calls,row.expected.calls);assert.equal(common.sinkIndex,row.expected.sinkIndex);assert.equal(result,row.expected.result);
 }
});

test('missing admission consumers cannot become successful starts or consume the active budget',()=>{
 const row=fixture.cases.find(row=>row.input.sourceUnit===4&&row.input.supports&&row.input.spawn&&row.input.attach);
 const {state,common,providers}=run(row),before=structuredClone(state);delete providers.attachToSource;
 assert.throws(()=>nativeAdmitQueuedCar(state,common,2,4,providers),/providers/);assert.deepEqual(state,before);
 assert.throws(()=>nativeFallbackCarRoadAdmission({sinkIndex:0,candidates:[]},2,false,{contextForSink:()=>{},updateSinkVisual:()=>{}}),/providers/);
});
