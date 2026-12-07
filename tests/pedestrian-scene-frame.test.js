import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativePedestrianBuildSceneFrame,nativePedestrianVisitSceneFrames}from'../src/pedestrian-scene-frame.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-scene-frame.json'));
test('walker scene scale, rotation, position and revision match320 whole original73da40 executions',()=>{
 assert.equal(fixture.cases.length,320);
 for(const row of fixture.cases){const input=structuredClone(row.input),frame=input.frame;assert.equal(nativePedestrianBuildSceneFrame(input.actor,input.common,input.appearanceFrame,frame,input.runtime),frame);assert.deepEqual(frame,row.frame);}
});
test('walker scene traversal filters actual appearance registrations and never creates an actor',()=>{
 const row=fixture.cases[0].input,runtime={...row.runtime,sceneInitialPosition:[0,0,0],sceneInitialRotation:[1,0,0,0,1,0,0,0,1]},commons=[{...row.common,activeIndex:0,appearanceIndex:2},{...row.common,activeIndex:-1,appearanceIndex:2},{...row.common,activeIndex:0,appearanceIndex:3}],lookups=[],submitted=[],notified=[];
 const state={visibleIds:[-1,3,0,1,2,0],commonCount:3,getCommon:id=>commons[id],getActor:id=>{lookups.push(id);return row.actor;},appearanceIndex:2,appearanceFrame:row.appearanceFrame,runtime,submit:(id,frame)=>submitted.push([id,structuredClone(frame)]),afterSubmit:frame=>notified.push(structuredClone(frame))};
 assert.equal(nativePedestrianVisitSceneFrames(state),2);assert.deepEqual(lookups,[0,0]);assert.deepEqual(submitted.map(row=>row[0]),[0,0]);assert.deepEqual(submitted.map(row=>row[1]),notified);
});
test('walker scene rejects an absent actor or unsupported special callback before changing output',()=>{
 const row=fixture.cases[0].input;
 for(const actor of[null,{...row.actor,flags:0x40000000}]){const frame=structuredClone(row.frame);assert.throws(()=>nativePedestrianBuildSceneFrame(actor,row.common,row.appearanceFrame,frame,row.runtime));assert.deepEqual(frame,row.frame);}
});
