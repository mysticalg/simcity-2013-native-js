import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleBuildSceneFrame,nativeVehicleVisitSceneFrames} from '../src/vehicle-scene-frame.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-scene-frame.json',import.meta.url)));
function bits(value){const buffer=new ArrayBuffer(4),view=new DataView(buffer);view.setFloat32(0,value,true);return view.getUint32(0,true);}
function frameEqual(actual,expected,context){
 assert.equal(actual.flags,expected.flags,context+' flags');assert.equal(actual.revision,expected.revision,context+' revision');
 for(const field of ['position','rotation'])assert.deepEqual(actual[field].map(bits),expected[field].map(bits),context+' '+field);
 assert.equal(bits(actual.scale),bits(expected.scale),context+' scale');
}
test('ordinary-car scene frames match whole original721bc0, including slopes, vertical, zero, appearance offsets and rotation composition',()=>{
 assert.equal(fixture.cases.length,320);
 fixture.cases.forEach(({input,frame},index)=>{const state=structuredClone(input),result=nativeVehicleBuildSceneFrame(state.handlerIdentity,state.common,state.appearanceFrame,state.frame,state.runtime);assert.equal(result,state.frame);frameEqual(result,frame,'case '+index);});
});
test('scene callback traversal matches whole83c260 filtering, duplicate IDs, original revisions and notification order',()=>{
 assert.equal(fixture.traversals.length,64);
 fixture.traversals.forEach(({input,submitted},index)=>{
  const state=structuredClone(input),actual=[],notifications=[];
  const count=nativeVehicleVisitSceneFrames({...state,getCommon:id=>state.commons[id],submit:(id,frame)=>actual.push({id,frame:structuredClone(frame)}),afterSubmit:(frame,basis)=>{assert.equal(basis,state.appearanceFrame);notifications.push(structuredClone(frame));}});
  assert.equal(count,submitted.length);assert.deepEqual(actual.map(row=>row.id),submitted.map(row=>row.id));
  actual.forEach((row,j)=>{frameEqual(row.frame,submitted[j].frame,'traversal '+index+' actor '+j);frameEqual(notifications[j],row.frame,'notification '+j);});
 });
});
test('missing native runtime inputs and drone frames are rejected before touching the frame',()=>{
 const state=structuredClone(fixture.cases[1].input),before=structuredClone(state.frame);
 assert.throws(()=>nativeVehicleBuildSceneFrame(0xcad37bd0,state.common,state.appearanceFrame,state.frame,state.runtime),/ordinary-car/);
 assert.throws(()=>nativeVehicleBuildSceneFrame(state.handlerIdentity,state.common,state.appearanceFrame,state.frame,{}),/runtime/);
 assert.deepEqual(state.frame,before);
});
