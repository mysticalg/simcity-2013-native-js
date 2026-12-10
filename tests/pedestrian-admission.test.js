import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeAdmitQueuedPedestrian,nativeInitializePedestrianSinkFlag}from'../src/pedestrian-admission.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-admission.json'));
test('actual walker pending admission matches96 whole745fc0 executions including fallback, failure and registration counts',()=>{
 assert.equal(fixture.cases.length,96);
 for(const row of fixture.cases){const actor={flag5c:0},state={actors:new Map([[row.id,actor]]),entries:row.initialEntryCounts.map(count=>({count,ids:[]})),activeCount:row.initialCount},common={entryIndex:row.entryIndex,sinkIndex:row.sinkIndex},trace=[];
  nativeAdmitQueuedPedestrian(state,common,row.id,row.sourceUnit,{prepareActor:id=>trace.push(['prepare',id]),attachToSource:(...args)=>{trace.push(['attach',...args]);return row.attach;},fallbackAdmission:(...args)=>{trace.push(['fallback',...args]);return row.fallback;},initializeSinkFlag:(actor,sink)=>{trace.push(['sink',sink]);actor.flag5c=row.sinkByte;},requestRemoval:id=>trace.push(['remove',id])});
  assert.deepEqual(trace,row.trace);assert.equal(state.activeCount,row.activeCount);assert.deepEqual(state.entries.map(row=>row.count),row.entryCounts);assert.deepEqual(state.entries.map(row=>row.ids),row.entryIds);assert.equal(actor.flag5c,row.flag5c);
 }
});
test('shared native sink Boolean preserves authored byte and absence defaults without car-specific initialization',()=>{
 for(const[property,expected]of[[null,0],[{type:13,flags:0,value:99},0],[{type:1,flags:0,value:7},7],[{type:1,flags:0x10,value:[255]},255]]){const actor={flag5c:9};nativeInitializePedestrianSinkFlag(actor,2,{sinkForIndex:()=>({properties:new Map([[0x0f111376,property]])})});assert.equal(actor.flag5c,expected);}
});
