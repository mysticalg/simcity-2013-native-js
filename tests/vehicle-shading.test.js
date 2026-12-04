import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {originalVehicleDiffuse,originalVehicleNormal,vehicleShaderBindings} from '../src/vehicle-shading.js';
const root=new URL('../assets/traffic/',import.meta.url),data=JSON.parse(readFileSync(new URL('catalog.json',root))),hash=b=>createHash('sha256').update(b).digest('hex');
test('generic car follows its original appearance reference and retains all four mesh-table entries',()=>{
 assert.equal(data.visual,'00b1b104:40e1c600:66b91bdf');assert.equal(data.appearance,'00b1b104:40e02d00:dc01b946');assert.equal(data.modelsProperty,'0d897169');
 assert.deepEqual(data.models.map(r=>r.reference[2]),['315f77e8','dfe2ff49','dfe2ff4a','dfe2ff4b']);
 for(const row of data.models){const bytes=readFileSync(new URL(row.file,root));assert.equal(hash(bytes),row.convertedSha256);const meshes=JSON.parse(bytes);assert.equal(meshes.reduce((n,m)=>n+m.position.length/3,0),row.vertices);for(const mesh of meshes){assert.ok(mesh.indices.every(i=>i>=0&&i<mesh.position.length/3));for(const descriptor of Object.values(mesh.textures)){assert.ok(descriptor.file);assert.ok(readFileSync(new URL(descriptor.file,root)).length);}}}
});
test('vehicle paint and normal helper receipts retain original sampler math independently of building materials',()=>{
 assert.match(data.shader.clips.diffuse.text,/lerp\( paintColor, diffuseTex.rgb, diffuseTex.a \)/);
 assert.match(data.shader.clips.normal.text,/normalMap.ga \* 2.0f - 0.9985f/);
 for(const clip of Object.values(data.shader.clips)){assert.equal(hash(Buffer.from(clip.text)),clip.sha256);assert.equal(Buffer.byteLength(clip.text),clip.bytes);}
 assert.equal(hash(readFileSync(new URL(data.shader.runtimeFile,root))),data.shader.runtimeSha256);
 const paint=[.25,.5,.75];assert.deepEqual(originalVehicleDiffuse(paint,[1,0,0,0]),paint);assert.deepEqual(originalVehicleDiffuse(paint,[1,0,0,1]),[1,0,0]);assert.deepEqual(originalVehicleDiffuse([0,0,0],[1,.5,.25,.5]),[.5,.25,.125]);
 assert.deepEqual(originalVehicleNormal([0,.5,1,.5]),originalVehicleNormal([1,.5,0,.5]),'red and blue do not supply tangent-space XY');
 const normal=originalVehicleNormal([0,1,0,1]);assert.equal(normal[2],0,'saturate prevents imaginary Z');
});
test('vehicle material cannot invent missing paint state or silently use building texture slots',()=>{
 const textures={0:'diffuse',1:'normal',5:'palette'};assert.deepEqual(vehicleShaderBindings(textures,.25),{diffuse:'diffuse',normal:'normal',paintPalette:'palette',paintCoordinate:.25});assert.throws(()=>vehicleShaderBindings(textures),/paint coordinate/);assert.throws(()=>vehicleShaderBindings({0:'diffuse',1:'normal',4:'building palette'},0),/slot 5/);
});
