import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeResetCarActor,nativeResetCarRouteState} from '../src/car-actor-state.js';
import {nativePrepareStartingCar} from '../src/car-actor-preparation.js';
import {nativeCarAdmissionProperties} from '../src/car-admission-properties.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-actor-state.json',import.meta.url)));

test('complete car reset matches 18 original executions including route release, cache bytes and untouched curve/inverse state',()=>{
 assert.equal(fixture.routine,'00725790');assert.equal(fixture.routeReset,'006b6b40');assert.equal(fixture.cases.length,18);
 for(const row of fixture.cases){
  const actor=structuredClone(row.initial),calls=[],rows=actor.rows.map(row=>row),reservations=actor.reservations,routeWords=actor.routeState.words,curve=actor.curve;
  const providers={detachRouteState(state,a,b){assert.equal(state,actor.routeState);calls.push(['detach',a,b]);state.words[3]=0x12345678;},notifyRouteStateRelease(state,notify){calls.push(['notify',notify,state.words[3]]);}};
  assert.equal(nativeResetCarActor(actor,row.defaults,providers),actor);assert.deepEqual(actor,row.expected);assert.deepEqual(calls,row.calls);
  assert.equal(actor.reservations,reservations);assert.equal(actor.routeState.words,routeWords);assert.equal(actor.curve,curve);rows.forEach((value,i)=>assert.equal(actor.rows[i],value));
 }
});

test('complete derived starting preparation matches 64 original executions with actor-entry changes, spawn absence and count wrap',()=>{
 assert.equal(fixture.startingRoutine,'00727530');assert.equal(fixture.startingCases.length,64);
 for(const row of fixture.startingCases){
  const input=row.input,calls=[],common={entryIndex:input.entryBefore},state={entries:[{count:input.count,ids:[]},{count:input.count,ids:[]}]};
  const spawned=nativePrepareStartingCar(state,common,input.id,{prepareActor(id,target){calls.push(['prepare',id,target]);common.entryIndex=input.entryAfter;},prepareSpawnPose(id){calls.push(['spawn',id]);return input.spawn;}});
  assert.equal(spawned,input.spawn);assert.deepEqual({calls,entryIndex:common.entryIndex,counts:state.entries.map(entry=>entry.count),ids:state.entries.flatMap(entry=>entry.ids)},row.expected);
 }
});

test('starting preparation uses actual optional-spawn control and consumes a supplied visual point before counting',()=>{
 for(const kind of ['missing-unit','no-point','sentinel','point']){
  const common={entryIndex:0,sinkIndex:0,position:[8,9,10],direction:[1,0,0]},state={entries:[{count:0,ids:[]}]},consumed=[],unit={};
  const result=nativePrepareStartingCar(state,common,7,{prepareActor(id,target){assert.deepEqual([id,target],[7,-1]);},transactionUnitIndex(id,offset){assert.deepEqual([id,offset],[7,16]);return kind==='missing-unit'?-1:4;},visualUnitForIndex(index){assert.equal(index,4);return unit;},sinkForIndex:index=>{assert.equal(index,0);return {identity:0x1bb6f93b};},consumeSpawnPose(value,sink){assert.equal(value,unit);consumed.push(sink);return kind==='no-point'?null:{position:kind==='sentinel'?[7,7,7]:[11,12,13],direction:[0,1,0]};},spawnPoseSentinel:[7,7,7]});
  const spawned=['sentinel','point'].includes(kind);assert.equal(result,spawned);assert.equal(state.entries[0].count,Number(spawned));assert.deepEqual(state.entries[0].ids,spawned?[7]:[]);
  assert.deepEqual(consumed,kind==='missing-unit'?[]:[0x1bb6f93b]);assert.deepEqual(common.position,kind==='point'?[11,12,13]:[8,9,10]);
 }
});

test('missing reset globals or route-release consumers refuse before resetting an owned actor',()=>{
 const row=fixture.cases.find(row=>row.initial.routeState.words[0]!==0xffffffff);
 for(const kind of ['globals','release']){
  const actor=structuredClone(row.initial),before=structuredClone(actor);
  assert.throws(()=>nativeResetCarActor(actor,kind==='globals'?{}:row.defaults,{}),/required/);assert.deepEqual(actor,before);
 }
 assert.throws(()=>nativeResetCarRouteState({words:Array(14).fill(0)},[0,0,0],{}),/release consumers/);
});

test('installed admission properties retain W1 visual flags and car appearance overrides without inventing unextracted absence',()=>{
 const source=JSON.parse(readFileSync(new URL('../assets/traffic/car-admission-properties.json',import.meta.url)));
 assert.equal(source.missing.length,0);assert.equal(Object.keys(source.units).length,126);assert.equal(Object.keys(source.sinks).length,17);assert.equal(Object.keys(source.entries).length,342);
 const logical=nativeCarAdmissionProperties(source,'sinks','1bb6f93b','logical'),visual=nativeCarAdmissionProperties(source,'sinks','1bb6f93b','visual');
 assert.equal(logical.get(0x0f111376),null);assert.deepEqual(visual.get(0x0f111376),{type:1,flags:32768,value:1});
 const car=nativeCarAdmissionProperties(source,'entries','40e0c600:66b91bdf','visual');assert.deepEqual(car.get(0x0ff671dc),{type:32,flags:32768,value:[0x6b4f5296,0,0]});
 const home=nativeCarAdmissionProperties(source,'units','2c59d37e-e5bc6ecd','unitResource');assert.equal(home.get(0x0c907ce5),null);assert.equal(home.get(0x0c91dba7),null);
 assert.throws(()=>visual.get(0xdeadbeef),/has not been recovered/);assert.throws(()=>nativeCarAdmissionProperties(source,'sinks','missing','logical'),/owner/);
});
