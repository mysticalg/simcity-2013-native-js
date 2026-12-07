import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarReservationNeedsRefresh} from '../src/car-reservation-validation.js';
import {nativeCarReservedDistance} from '../src/car-reserved-distance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-reservation-validation.json',import.meta.url)));
function setup(input){
 const r=structuredClone(input),actor=r.actor,calls=[],context={directional:r.directional},common={sinkIndex:5},record={agentId:7,previousParameter:r.parameter};
 const state={roadGraph:r.graph,primary:r.samples.map(samples=>({samples})),pathStates:r.pathFlags.map(flags=>({flags})),laneIntervals:r.samples.map(()=>({minimum:[0,0,0,0],maximum:[1,1,1,1]}))};
 const p={contextForSink(sink,flag){calls.push(['context',sink,flag]);return context;},reservationTarget(key){calls.push(['target',key]);return r.targets[key];},reservationCounter:key=>r.counters[key]??null,notifyRouteChange(value,path){assert.equal(value,context);calls.push(['notify',path]);}};
 if(!r.realDistance)p.reservedDistance=(car,value,row,parameter,path,direction,current,side)=>{assert.equal(car,actor);assert.equal(value,common);assert.equal(row,record);calls.push(['distance',parameter,path,direction,current,side]);return r.distance;};
 const snapshot=()=>({flags:actor.flags,resourceBudget:actor.resourceBudget,field1a0:actor.field1a0,reservations:actor.reservations,counters:r.counters,calls});
 return {r,actor,state,common,record,p,calls,snapshot};
}
test('reservation validation matches 512 original complete executions including invalid releases and missing-counter retention',()=>{
 assert.equal(fixture.validations.length,512);
 for(const[index,row]of fixture.validations.entries()){const v=setup(row.input),result=nativeCarReservationNeedsRefresh(v.state,v.actor,v.common,v.record,0,v.r.direction,v.p);assert.deepEqual({result,state:v.snapshot()},row.expected,`original validator ${index}`);}
});
test('ordinary retained destination traversal matches 384 original executions using real cached paths and authored continuation',()=>{
 assert.equal(fixture.distances.length,384);
 for(const[index,row]of fixture.distances.entries()){const v=setup(row.input),distance=nativeCarReservedDistance(v.state,v.actor,v.common,v.record,v.r.targetParameter,v.r.targetPath,v.r.targetDirection,0,v.r.direction,v.p);assert.deepEqual({distance,calls:v.calls},row.expected,`original reserved distance ${index}`);}
});
test('reservation validation composes the real retained-distance query and release across 128 original executions',()=>{
 assert.equal(fixture.compositions.length,128);let retained=0,released=0;
 for(const[index,row]of fixture.compositions.entries()){const v=setup(row.input),result=nativeCarReservationNeedsRefresh(v.state,v.actor,v.common,v.record,0,v.r.direction,v.p);assert.deepEqual({result,state:v.snapshot()},row.expected,`original retained reservation ${index}`);if(result)released++;else retained++;}
 assert.ok(retained>0&&released>0);
});
