import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarLaneAtCachedPath,nativePrepareCarRoadHorizons,nativePrepareCarRoadOccupancy} from '../src/car-road-horizons.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-road-horizons.json',import.meta.url)));
function state(r){return {identity30:0x54abdf8c,distance2a4:r.distance2a4,roadStyles:r.laneCounts.map(laneCount=>({laneCount})),pathProfiles:r.laneCounts.map((_,styleIndex)=>({styleIndex})),pathStates:r.pathFlags.map(flags=>({flags})),primary:r.samples.map(samples=>({samples})),laneIntervals:r.bounds,excludedKinds:Array(8).fill(0),roadGraph:{paths:r.laneCounts.map((_,path)=>({nodes:[path,path+1],nodeRecord:path})),nodeKinds:[0,1,2,3]}};}
test('future-lane transitions match640whole original calls with the actual byte3 and shared road style indices',()=>{
 assert.equal(fixture.laneCases.length,640);for(const[index,row]of fixture.laneCases.entries()){const r=row.input,actor={rows:r.rows,laneBytes:[r.lane,r.lane,r.lane]},result=nativeCarLaneAtCachedPath(state(r),actor,7,r.index,{});assert.equal(result,row.expected,'native720a60 '+index);}
});
test('occupancy prepass matches512whole original calls, retained lookahead sums and actual encoded-path vector appends',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(fixture.constants).map(([key,row])=>[key,row.value])),{occupancyEarlyCurveParameter:Math.fround(.8),occupancyMinimumHorizon:40,occupancyMaximumHorizon:200});
 assert.equal(fixture.occupancyCases.length,512);for(const[index,row]of fixture.occupancyCases.entries()){
  const r=row.input,calls=[],actor={flags:r.flags,currentSpeed:r.currentSpeed,field178:r.curveParameter,field17c:r.entryParameter,laneBytes:[r.lane,r.lane,r.lane]},before=structuredClone(actor);
  nativePrepareCarRoadOccupancy(state(r),{agentId:7,previousParameter:r.parameter},r.path,r.direction,{getOrCreateActor:id=>{calls.push(['actor',id]);return actor;},cachedPath:(value,id,index)=>{assert.equal(value,actor);assert.equal(id,7);calls.push(['cache',index]);return r.cache[index]??-1;},appendSecondaryPath:(path,direction,encoded)=>calls.push(['append',path,direction,encoded])});
  assert.deepEqual({calls},row.expected,'native72b690 '+index);assert.deepEqual(actor,before);
 }
});
test('preplanning stop/speed horizons match512whole original calls including real lane kernels and secondary path appends',()=>{
 assert.equal(fixture.horizonCases.length,512);for(const[index,row]of fixture.horizonCases.entries()){
  const r=row.input,calls=[],actor={flags:r.flags,field16c:r.front,field164:r.horizon,stopDistance174:r.stopDistance,currentSpeed:r.currentSpeed,field178:r.curveParameter,field17c:r.entryParameter,curveSamples:r.curveSamples,laneBytes:[r.lane,r.lane,r.lane],rows:r.rows};
  class SpecialPaths extends Map{has(path){calls.push(['special',path]);return r.special.includes(path);}}
  const p={getOrCreateActor:id=>{calls.push(['actor',id]);return actor;},cachedPath:(value,id,index)=>{assert.equal(value,actor);assert.equal(id,7);calls.push(['cache',index]);return r.cache[index]??-1;},routeGeometry:{specialPaths:new SpecialPaths()},roadJunctionClear:(record,value,path,direction)=>{assert.equal(record.agentId,7);assert.equal(value,actor);calls.push(['clear',path,direction]);return r.clear;},junctionSpeed:(id,node,path,next)=>{calls.push(['speed',id,node,path,next]);return r.speed;},junctionStopsTraffic:(node,path)=>{calls.push(['stop',node,path]);return r.stop;},junctionKind:(node,path)=>{calls.push(['kind',node,path]);return r.kind;},roadJunctionMustYield:(record,value,path,direction,index)=>{assert.equal(value,actor);calls.push(['yield',path,direction,index]);return r.yield;},appendSecondaryPath:(path,direction,encoded)=>calls.push(['append',path,direction,encoded])};
  nativePrepareCarRoadHorizons(state(r),{agentId:7,previousParameter:r.parameter},r.path,r.direction,p);assert.deepEqual({flags:actor.flags,field188:actor.field188,field18c:actor.field18c,field190:actor.field190,calls},row.expected,'native72fbc0 '+index);
 }
});
