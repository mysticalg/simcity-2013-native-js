import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAllocateCarActorStorage,nativeCarActorAllocationPolicy,nativeValidateSavedCarActorStorage} from '../src/car-actor-allocation.js';
import {nativeConstructCarActor,nativeResetCarActor} from '../src/car-actor-state.js';
import {nativeGetOrCreateCarActor} from '../src/car-actor-storage.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-fresh-storage.json',import.meta.url)));

test('fresh host-zero backing matches an explicit input to the whole original constructor and copy',()=>{
 assert.equal(nativeCarActorAllocationPolicy.kind,'browser-host-policy');assert.equal(fixture.cases.length,49);
 const row=fixture.cases[0],storage=nativeAllocateCarActorStorage();assert.equal(row.hostZeroBacking,true);
 assert.deepEqual(storage.curveSamples,Array(10).fill(0));assert.equal(storage.inverse38,0);
 const actor=nativeConstructCarActor(storage,row.defaults),{allocationPolicy,...payload}=actor;
 assert.deepEqual(payload,row.constructed);assert.deepEqual(row.copied,row.constructed);
 assert.deepEqual(allocationPolicy,{format:1,id:'browser-fresh-zero-backing-v1'});
 for(const nonzero of fixture.cases.slice(1)){
  const candidate=structuredClone(nonzero.initial);nativeConstructCarActor(candidate,nonzero.defaults);
  assert.deepEqual(candidate,nonzero.constructed);assert.deepEqual(nonzero.copied,nonzero.constructed);
 }
});

test('only new allocation gets zeros; source reset, repeated lookup and saved bytes retain written values',()=>{
 const defaults=fixture.cases[0].defaults,state={actors:new Map()},p={allocateActorStorage:nativeAllocateCarActorStorage,constructorDefaults:defaults};
 const actor=nativeGetOrCreateCarActor(state,7,p),samples=actor.curveSamples,curve=actor.curve;
 actor.curveSamples.splice(0,10,...Array.from({length:10},(_,index)=>index*3.25));actor.curve[0][1]=91;actor.inverse38=.125;actor.rows[2][1]=67;actor.rows[2][2]=123;
 assert.equal(nativeGetOrCreateCarActor(state,7,p),actor);
 nativeResetCarActor(actor,defaults,{});
 assert.equal(actor.curveSamples,samples);assert.equal(actor.curve,curve);assert.equal(actor.curveSamples[9],29.25);assert.equal(actor.curve[0][1],91);assert.equal(actor.inverse38,.125);assert.deepEqual(actor.rows[2],[-1,67,123]);
 const saved=JSON.parse(JSON.stringify(actor)),before=JSON.stringify(saved);assert.equal(nativeValidateSavedCarActorStorage(saved),saved);assert.equal(JSON.stringify(saved),before);
 const next=nativeGetOrCreateCarActor(state,8,p);assert.deepEqual(next.curveSamples,Array(10).fill(0));assert.notEqual(next.curveSamples,actor.curveSamples);
});

test('restore preserves known older bytes and rejects pre-release unknown backing or unsupported policies without mutation',()=>{
 const known=structuredClone(fixture.cases[1].constructed);assert.equal(nativeValidateSavedCarActorStorage(known),known);assert.equal(Object.hasOwn(known,'allocationPolicy'),false);
 for(const change of [value=>value.curveSamples[9]=null,value=>value.field1a0=null,value=>value.inverse38=null,value=>value.allocationPolicy={format:99,id:'other'}]){
  const unknown=structuredClone(known);change(unknown);const before=JSON.stringify(unknown);assert.throws(()=>nativeValidateSavedCarActorStorage(unknown),/unknown backing storage|Unsupported saved/);assert.equal(JSON.stringify(unknown),before);
 }
});
