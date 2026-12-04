import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Euler,Matrix4,Quaternion,Vector3} from "three";
import {ribbonEdges,regionalPathGeometry,hasRegionalPath} from "../src/highway-geometry.js";
const json=p=>JSON.parse(readFileSync(p)),definition=json('assets/roads/railways/runtime.json');
test("original railway track rows retain both original atlases and unresolved foundation/material evidence",()=>{
 const source=json('assets/roads/railways/catalog.json');assert.equal(definition.entry,0x7b7a0394);
 assert.deepEqual(definition.ribbons.map(r=>r.row),['3/0','3/1','3/2','3/3']);assert.equal(definition.sweeps.length,0);
 assert.deepEqual(Object.keys(definition.textures).sort(),['9842b1a9','e3fb6584']);
 assert.equal(source.unsupported.length,4);assert.ok(source.unsupported.every(r=>r.reason));
 for(const ribbon of definition.ribbons){assert.equal(ribbon.transforms.length,2);assert.equal(ribbon.transforms[0].scale[1],21);assert.equal(ribbon.worldSize[1],8);}
 for(const image of Object.values(definition.textures)){const bytes=readFileSync('assets/roads/'+image.file);assert.equal(bytes.readUInt32BE(16),image.width);assert.equal(bytes.readUInt32BE(20),image.height);}
});
test("compound rail edges preserve nonuniform parent scale after child rotation, while retaining the eight-metre texture period",()=>{
 for(const ribbon of definition.ribbons){
  const actual=ribbonEdges(ribbon),matrix=new Matrix4();
  for(const t of ribbon.transforms){matrix.multiply(new Matrix4().compose(new Vector3(...t.offset),new Quaternion().setFromEuler(new Euler(...t.rotation.map(v=>v*Math.PI/180),'ZYX')),new Vector3(...t.scale)));}
  for(const [i,side] of [-.5,.5].entries()){
   const expected=new Vector3(ribbon.worldSize[0]*side,0,0).applyMatrix4(matrix);assert.ok(expected.distanceTo(new Vector3(...actual.edges[i]))<1e-12);
  }
  assert.equal(actual.period,8);assert.equal(actual.reflected,matrix.determinant()<0);
 }
 const ribbon=definition.ribbons[0],edges=ribbonEdges(ribbon).edges;
 assert.ok(Math.abs(Math.abs(edges[1][2]-edges[0][2])-Math.sin(Math.PI/180)*20)<1e-12);
 assert.throws(()=>ribbonEdges({...ribbon,transforms:[{scale:[0,1,1],offset:[0,0,0],rotation:[0,0,0]}]}));
});
test("rail sleeper UVs repeat by original worldSize rather than compound scaleY=21",()=>{
 const control=[[-1600,1200,-820],[-1600+3200/3,1200,-820],[-1600+6400/3,1200,-820],[1600,1200,-820]],records=[{entryId:definition.entry,path:1,controls:control}];
 const batches=regionalPathGeometry(records,[0,0],-870,definition);
 for(const batch of batches.values())for(let i=0;i<batch.positions.length;i+=3){const x=batch.positions[i],v=batch.uv[i/3*2+1];assert.ok(Math.abs(v+(x+1600)/8)<1e-6);}
});
test("all ten original layouts preserve rail source curves, with no ordinary rail imagery for Sunrunner Bay",()=>{
 let empty=0,rendered=0;
 for(const folder of ['cape-trinity','sunrunner-bay','whitewater-valley']){
  const dir='assets/regions/'+folder+'/',manifest=json(dir+'region.json'),curves=json(dir+'0-paths.json').curves,before=JSON.stringify(curves);
  for(const site of manifest.sites){
   const batches=regionalPathGeometry(curves,site.origin,manifest.seaZ,definition);
   if(folder==='sunrunner-bay'){assert.equal(hasRegionalPath(curves,site.origin,definition.entry),false);assert.equal(batches.size,0);empty++;}
   else{assert.equal(batches.size,2);rendered++;}
   for(const batch of batches.values()){
    assert.ok(batch.positions.every(Number.isFinite));assert.equal(batch.uv.length,batch.positions.length/3*2);
    assert.ok(batch.indices.every(i=>i>=0&&i<batch.positions.length/3));
    for(let i=0;i<batch.positions.length;i+=3){const [x,y]=batch.positions.slice(i,i+2);assert.ok(Math.abs(x)<=1536+1e-7&&Math.abs(y)<=1536+1e-7);assert.ok(Math.abs(x)>=1024-1e-7||Math.abs(y)>=1024-1e-7);}
   }
  }
  assert.equal(JSON.stringify(curves),before);
 }
 assert.equal(empty,2);assert.equal(rendered,8);
});
