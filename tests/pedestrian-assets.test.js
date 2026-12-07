import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {OriginalPedestrianPose} from '../src/pedestrian-pose.js';
const root=new URL('../assets/pedestrians/',import.meta.url),read=file=>readFileSync(new URL(file,root)),json=file=>JSON.parse(read(file)),catalog=json('catalog.json'),source=json('source.json');
test('original common Sim extraction covers29parts,23source models and exact recovered resources',()=>{
 assert.equal(catalog.impostorClass.parts.length,29);assert.equal(Object.keys(catalog.models).length,23);assert.equal(catalog.impostorClass.angles,8);
 for(const[file,row]of Object.entries(source.files)){const raw=read(file);assert.equal(raw.length,row.bytes,file);assert.equal(createHash('sha256').update(raw).digest('hex'),row.sha256,file);}
 for(const part of catalog.impostorClass.parts){assert.ok(catalog.models[part.model]);assert.ok(part.width>0&&part.height>0);assert.ok(part.bounds.length===6);}
 assert.equal(catalog.palettes.body.width,256);assert.equal(catalog.palettes.body.height,32);assert.equal(catalog.palettes.clothes.source,'2f4e681b:00000000:14c5f13f');assert.equal(catalog.paletteReferences.length,8);
});
test('actual source/normal raster roles survive varying RW4 section order',()=>{
 const a=json(catalog.models.e5537fab.file),b=json(catalog.models.a4eb8b32.file),head=json(catalog.models['50077bb0'].file);
 assert.ok(a.sourceTexture.section>a.normalTexture.section);assert.ok(b.sourceTexture.section<b.normalTexture.section);assert.ok(head.sourceTexture.section<head.normalTexture.section);
 for(const row of Object.values(catalog.models)){const model=json(row.file);assert.equal(model.sourceTexture.width,256);assert.equal(model.sourceTexture.height,256);if(model.normalTexture)assert.ok([32,128].includes(model.normalTexture.width));}
});
test('three original body rigs keep all joints, movement clips, skin weights and moving head positions',()=>{
 for(const id of ['e5537fab','a4eb8b32','fac9b16d']){
  const model=json(catalog.models[id].file);assert.equal(model.skeleton.joints.length,24);assert.equal(model.clips['2a72b9a8'].channels.length,24);
  const pose=new OriginalPedestrianPose(model),mesh=model.meshes[0],positions=new Float32Array(mesh.position.length),normals=new Float32Array(mesh.normal.length);
  for(let i=0;i<mesh.skinWeight.length;i+=4)assert.equal(mesh.skinWeight.slice(i,i+4).reduce((a,b)=>a+b,0),1);
  pose.sample('2a72b9a8',0).deform(mesh,positions,normals);const first=positions.slice(),head=pose.attachment('Male_Head');
  assert.ok(head.z>1&&head.z<2);assert.ok([...positions,...normals].every(Number.isFinite));
  pose.sample('2a72b9a8',.37).deform(mesh,positions,normals);assert.notDeepEqual(positions,first);assert.ok([...positions,...normals].every(Number.isFinite));
  assert.throws(()=>pose.attachment('male_head'),/joint missing/);assert.throws(()=>pose.sample('not-original',0),/clip/);
 }
});
