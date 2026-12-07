import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehiclePackedTransform,nativeVehicleSceneMatrix} from '../src/vehicle-scene-matrix.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-scene-matrix.json',import.meta.url)));
function bits(value){const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);}
test('complete native frame matrices match96 whole original GPU batches, scalar/four-at-a-time/partial-buffer paths',()=>{
 assert.equal(fixture.cases.length,96);
 for(const row of fixture.cases)row.frames.forEach((frame,index)=>{
  const packed=nativeVehiclePackedTransform(frame);assert.deepEqual(packed.map(bits),row.packed[index].map(bits));
  const matrix=nativeVehicleSceneMatrix(frame);assert.equal(matrix.length,16);assert.deepEqual([matrix[3],matrix[7],matrix[11],matrix[15]],[0,0,0,1]);assert.deepEqual(matrix.filter((_,i)=>i%4!==3).map(bits),packed.map(bits));
 });
});
test('native GPU packing reads stored basis/scale even when transform flagbits are clear',()=>{
 const frame={flags:0,revision:0,position:[10,20,30],scale:2,rotation:[0,1,0,-1,0,0,0,0,1]};
 assert.deepEqual(nativeVehicleSceneMatrix(frame),[0,2,0,0,-2,0,0,0,0,0,2,0,10,20,30,1]);
 assert.throws(()=>nativeVehicleSceneMatrix({...frame,rotation:undefined}),/Complete original/);
 assert.throws(()=>nativeVehicleSceneMatrix({...frame,scale:Infinity}),/Complete original/);
});
