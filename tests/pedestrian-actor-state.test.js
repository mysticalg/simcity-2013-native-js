import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeConstructPedestrianActor,nativeResetPedestrianActor,nativeGetOrCreatePedestrianActor,nativePrepareStartingPedestrian}from'../src/pedestrian-actor-state.js';
import{nativePedestrianRuntimeSource,pedestrianActorSourceReference,pedestrianActorInitialMotion,pedestrianSceneZeroReference}from'../src/pedestrian-runtime.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-actor.json'));
test('pedestrian construction/reset match128 whole native executions with captured and varied explicit defaults',()=>{
 assert.equal(fixture.cases.length,128);
 for(const row of fixture.cases){const actor={inverse38:17,curveDC:[8]};(row.mode==='construct'?nativeConstructPedestrianActor:nativeResetPedestrianActor)(actor,row.defaults);for(const[key,value]of Object.entries(row.expected))assert.deepEqual(actor[key],value);assert.equal(actor.inverse38,17);assert.equal('curveDC'in actor,row.mode==='construct');}
 assert.equal(nativePedestrianRuntimeSource.sourceReceiptSha256,fixture.runtimeCaptureSha256);assert.deepEqual(pedestrianActorSourceReference,fixture.cases[0].defaults.sourceReference);assert.deepEqual(pedestrianActorInitialMotion,fixture.cases[0].defaults.motion);assert.deepEqual(pedestrianSceneZeroReference,fixture.cases[0].defaults.zeroReference);
});
test('actual walker start owns one canonical actor and initializes shared typed attributes through walker reset',()=>{
 const state={actors:new Map()},actor=nativeGetOrCreatePedestrianActor(state,7);actor.curveDC=[42];actor.velocity78=10;assert.equal(nativeGetOrCreatePedestrianActor(state,7),actor);
 const reference={slot:7,stamp:19};const providers={transactionReference:()=>reference,resolveTransactionReference:()=>7,shapeForEntry:()=>({attribute34:[1,0],attribute38:[2,0]})};
 assert.equal(nativePrepareStartingPedestrian(state,{entryIndex:0},7,providers),true);assert.equal(state.actors.size,1);assert.equal(state.actors.get(7),actor);assert.equal(actor.attribute34,1);assert.equal(actor.attribute38,2);assert.equal(actor.inverse38,.5);assert.equal(actor.velocity78,pedestrianActorInitialMotion[0]);assert.equal('curveDC'in actor,false);
});
