import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeTwoArmStopControls,nativeRoadJunctionStopsTraffic} from '../src/road-node-stop-control.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-node-stop-control.json',import.meta.url)));
test('512 whole original006C74A0 getters retain every kind, actual counters, signal phase switches and timer thresholds',()=>{
 assert.equal(fixture.cases.length,512);
 for(const[index,row]of fixture.cases.entries()){
  const r=row.input,record={records:r.records.map(row=>({encoded:row.encoded})),connectionKinds:r.records.map(row=>row.kind),controlCounts:r.records.map(row=>row.counts),signalPhases:r.signalPhases};
  assert.equal(nativeRoadJunctionStopsTraffic({nodes:new Map(r.present?[[0,record]]:[])},0,r.path,{runtime:r.runtime}),row.expected,'whole original stop-control getter '+index);
 }
});
test('fresh two-arm controls own the three zero words written by actual006CBC00 and remain mutable',()=>{
 assert.deepEqual(fixture.constructor,{counts:[0,0,0],bufferBytes:12,capacityBytes:12});
 const record={records:[{encoded:0},{encoded:2}],connectionKinds:[1,1]},manager={nodes:new Map([[0,record]])};
 assert.deepEqual(nativeInitializeTwoArmStopControls(record),[fixture.constructor.counts,fixture.constructor.counts]);
 assert.equal(nativeRoadJunctionStopsTraffic(manager,0,0),false);record.controlCounts[0][0]=1;assert.equal(nativeRoadJunctionStopsTraffic(manager,0,0),true);
 assert.equal(nativeRoadJunctionStopsTraffic(manager,0,1),false);assert.throws(()=>nativeInitializeTwoArmStopControls(record),/Fresh original/);
});
test('unknown counters and signal owners cannot silently become green lights',()=>{
 const record={records:[{encoded:0}],connectionKinds:[1]},manager={nodes:new Map([[0,record]])};
 assert.throws(()=>nativeRoadJunctionStopsTraffic(manager,0,0),/count owner/);record.connectionKinds[0]=5;assert.throws(()=>nativeRoadJunctionStopsTraffic(manager,0,0),/signal-phase owner/);
});
