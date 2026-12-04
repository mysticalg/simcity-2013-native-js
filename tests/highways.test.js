import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {highwayGeometry,highwayChains,clipHighwayTriangle,FREEWAY_ENTRY} from "../src/highway-geometry.js";
const json=p=>JSON.parse(readFileSync(p)),definition=json('assets/roads/highways/runtime.json');
const area=tri=>{const [a,b,c]=tri,u=b.slice(0,3).map((v,i)=>v-a[i]),v=c.slice(0,3).map((v,i)=>v-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
const curve=(a,b,path=1)=>({entryId:FREEWAY_ENTRY,path,controls:[a,a.map((v,i)=>v+(b[i]-v)/3),a.map((v,i)=>v+2*(b[i]-v)/3),b]});
test("original ordinary freeway retains all twelve components and its shared barrier model",()=>{
 const source=json('assets/roads/highways/catalog.json');assert.equal(definition.entry,FREEWAY_ENTRY);
 assert.equal(definition.ribbons.length,10);assert.equal(definition.sweeps.length,2);
 assert.deepEqual([...definition.ribbons,...definition.sweeps].map(r=>r.row).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
 assert.deepEqual(definition.ribbons.filter(r=>r.rotation[1]).map(r=>r.rotation[1]),[90,-90]);
 assert.deepEqual(definition.sweeps.map(s=>s.offset),[[5.5,0,0],[-5.5,0,0]]);
 const model=definition.models.fe0cafe7;assert.equal(model.position.length/3,12);assert.equal(model.indices.length/3,6);
 assert.ok(model.indices.every(i=>i>=0&&i<12));assert.equal(Object.keys(definition.textures).length,3);
 assert.ok(Object.values(source.sources).every(s=>s.sha256.length===64));assert.equal(source.appearanceTables.bcc53802.length,12);
});
test("regional clipping preserves XYZ and UV planes, with no inner-city faces or duplicate vertical boundaries",()=>{
 const p=(x,y)=>[x,y,7,x/3200,y/3200],source=[[p(-1600,-1600),p(1600,-1600),p(-1600,1600)],[p(1600,-1600),p(1600,1600),p(-1600,1600)]];
 const result=source.flatMap(clipHighwayTriangle);let total=0;
 for(const tri of result){total+=area(tri);for(const [x,y,z,u,v] of tri){assert.ok(Math.abs(x)<=1536&&Math.abs(y)<=1536);assert.equal(z,7);assert.ok(Math.abs(u-x/3200)<1e-12&&Math.abs(v-y/3200)<1e-12);}
  const x=tri.reduce((s,p)=>s+p[0],0)/3,y=tri.reduce((s,p)=>s+p[1],0)/3;assert.ok(Math.abs(x)>=1024||Math.abs(y)>=1024);
 }
 assert.equal(total,3072**2-2048**2);
 const wall=[[-1024,-1400,0,0,0],[-1024,-1200,0,0,1],[-1024,-1200,20,1,1]];
 assert.equal(clipHighwayTriangle(wall).reduce((n,t)=>n+area(t),0),2000);
 assert.deepEqual(clipHighwayTriangle([[0,0,0,0,0],[1,0,0,1,0],[0,1,0,0,1]]),[]);
});
test("freeway spline chains respect path identity and disconnected branches",()=>{
 const a=curve([0,0,0],[10,0,0]),b=curve([10,0,0],[20,0,0]),c=curve([100,0,0],[110,0,0]),other=curve([20,0,0],[30,0,0],2);
 assert.deepEqual(highwayChains([b,c,other,a]).map(c=>c.length).sort(),[1,1,2]);
 assert.throws(()=>highwayChains([{...a,controls:[[NaN,0,0],...a.controls.slice(1)]}]));
});
test("ribbons retain authored elevation and longitudinal phase through display clipping",()=>{
 const ribbon=definition.ribbons.find(r=>r.row===2),fixture={...definition,ribbons:[ribbon],sweeps:[]};
 const records=[curve([-1600,1200,-820],[1600,1200,-820])],before=JSON.stringify(records);
 const result=highwayGeometry(records,[0,0],-870,fixture).get(ribbon.texture);assert.ok(result.positions.length);
 for(let i=0;i<result.positions.length;i+=3){const x=result.positions[i],z=result.positions[i+2],v=result.uv[i/3*2+1];
  assert.ok(Math.abs(z-(50+ribbon.offset[2]+.12))<1e-10);assert.ok(Math.abs(v+(x+1600)/ribbon.worldSize[1])<1e-6);
 }
 assert.equal(JSON.stringify(records),before);
});
test("all ten native city surroundings use only bounded original freeway geometry",()=>{
 let count=0;
 for(const folder of ['cape-trinity','sunrunner-bay','whitewater-valley']){
  const dir='assets/regions/'+folder+'/',manifest=json(dir+'region.json'),curves=json(dir+'0-paths.json').curves;
  for(const site of manifest.sites){
   const before=JSON.stringify(curves),batches=highwayGeometry(curves,site.origin,manifest.seaZ,definition);assert.equal(batches.size,3);assert.equal(JSON.stringify(curves),before);
   for(const batch of batches.values()){
    assert.ok(batch.positions.every(Number.isFinite));assert.equal(batch.uv.length,batch.positions.length/3*2);
    assert.ok(batch.indices.every(i=>i>=0&&i<batch.positions.length/3));
    for(let i=0;i<batch.positions.length;i+=3){const [x,y]=batch.positions.slice(i,i+2);assert.ok(Math.abs(x)<=1536+1e-7&&Math.abs(y)<=1536+1e-7);assert.ok(Math.abs(x)>=1024-1e-7||Math.abs(y)>=1024-1e-7);}
   }
   count++;
  }
 }
 assert.equal(count,10);
});

test("authored freeway endpoints retain original interchange alignment and the known Norwich trim discrepancy",async()=>{
 const {Vector3}=await import("three"),{interchangeMatrix}=await import("../src/interchange-transforms.js");
 let units=0,submillimetre=0,maxDistance=0;
 for(const folder of ['cape-trinity','sunrunner-bay','whitewater-valley']){
  const dir='assets/regions/'+folder+'/',manifest=json(dir+'region.json'),source=json(dir+'0-paths.json');
  const endpoints=source.curves.filter(c=>c.entryId===FREEWAY_ENTRY).flatMap(c=>[c.controls[0],c.controls[3]]).map(p=>new Vector3(p[0],p[1],p[2]-manifest.seaZ));
  for(const unit of source.units.filter(u=>u.id===0x30360939)){
   const matrix=interchangeMatrix(unit,manifest.seaZ);let worst=0;
   for(const x of [-128,128]){const p=new Vector3(x,88,0).applyMatrix4(matrix);worst=Math.max(worst,Math.min(...endpoints.map(q=>p.distanceTo(q))));}
   if(worst<.001)submillimetre++;maxDistance=Math.max(maxDistance,worst);units++;
  }
 }
 assert.equal(units,5);assert.equal(submillimetre,4);assert.ok(maxDistance>.96&&maxDistance<.97);
});
