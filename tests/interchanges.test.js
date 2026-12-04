import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Vector3} from "three";
import {INTERCHANGE_UNIT,interchangeMatrix} from "../src/interchange-transforms.js";
const json=p=>JSON.parse(readFileSync(p)),base="assets/roads/interchanges/";
test("shipped interchange mesh retains original elevation, atlas dimensions and internal path tables",()=>{
 const catalog=json(base+"catalog.json"),runtime=json(base+"runtime.json"),buffer=readFileSync(base+runtime.model),vertices=runtime.vertices;
 const model={position:Array.from({length:vertices*3},(_,i)=>buffer.readFloatLE(i*4)),normal:Array.from({length:vertices*3},(_,i)=>buffer.readFloatLE(vertices*12+i*4)),uv:Array.from({length:vertices*2},(_,i)=>buffer.readFloatLE(vertices*24+i*4)),indices:Array.from({length:runtime.indices},(_,i)=>buffer.readUInt16LE(vertices*32+i*2))};
 assert.equal(buffer.length,vertices*32+runtime.indices*2);assert.equal(createHash("sha256").update(buffer).digest("hex"),catalog.geometrySha256);
 assert.ok(Math.min(...model.uv)<0);
 assert.equal(runtime.unit,INTERCHANGE_UNIT);assert.equal(model.position.length/3,5610);assert.equal(model.indices.length/3,3221);
 assert.equal(model.normal.length,model.position.length);assert.ok(model.normal.every(Number.isFinite));assert.equal(model.uv.length,5610*2);
 assert.ok(model.indices.every(i=>i>=0&&i<5610));assert.ok(Math.max(...model.position.filter((_,i)=>i%3===2))>10);
 assert.deepEqual(catalog.textures.map(t=>[t.section,t.width,t.height]),[[11,512,64],[13,16,16],[15,512,64]]);
 assert.equal(runtime.diffuse,catalog.textures[0].file);const image=readFileSync(base+runtime.diffuse);assert.equal(image.readUInt32BE(16),512);assert.equal(image.readUInt32BE(20),64);
 assert.equal(catalog.internalPaths['0cc8fe7a'].length,11);assert.equal(catalog.internalPaths['0caa6841'].length,22);
 assert.equal(catalog.sources.length,2);assert.ok(catalog.sources.every(s=>s.sha256.length===64));
});
test("original city interchange transforms agree with regional placements after origin translation",()=>{
 let count=0;
 for(const name of ['cape-trinity','sunrunner-bay','whitewater-valley']){
  const dir='assets/regions/'+name+'/',region=json(dir+'region.json'),global=json(dir+'0-paths.json').units.filter(u=>u.id===INTERCHANGE_UNIT);
  for(const site of region.sites)for(const local of json(dir+site.paths).units.filter(u=>u.id===INTERCHANGE_UNIT)){
   const match=global.find(u=>Math.hypot(u.position[0]-local.position[0]-site.origin[0],u.position[1]-local.position[1]-site.origin[1])<.001);
   assert.ok(match);const localMatrix=interchangeMatrix(local,region.seaZ),world=interchangeMatrix(match,region.seaZ);
   for(const point of [[0,0,0],[128,88,17],[-128,-40,1]]){
    const a=new Vector3(...point).applyMatrix4(localMatrix),b=new Vector3(...point).applyMatrix4(world).sub(new Vector3(...site.origin,0));
    assert.ok(a.distanceTo(b)<.001);
   }
   count++;
  }
 }
 assert.equal(count,5);
 const u={id:INTERCHANGE_UNIT,position:[10,20,-850],scale:2,rotation:[0,1,0,-1,0,0,0,0,1]};
 assert.deepEqual(new Vector3(3,4,5).applyMatrix4(interchangeMatrix(u,-870)).toArray(),[2,26,30]);
 assert.throws(()=>interchangeMatrix({...u,scale:NaN},-870));
});
