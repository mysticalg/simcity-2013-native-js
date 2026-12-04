import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {SurroundingsField,surroundingsGeometry} from "../src/surroundings.js";
import {HeightField} from "../src/terrain.js";
const json=p=>JSON.parse(readFileSync(p)),buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test("all ten native surrounding rings preserve source receipts and match every rendered city edge",()=>{
 let sites=0;
 for(const name of ['cape-trinity','sunrunner-bay','whitewater-valley']){
  const dir='assets/regions/'+name+'/',manifest=json(dir+'region.json'),source=json(dir+'surroundings-source.json');
  assert.ok(Object.keys(source.sourceTiles).length);assert.equal(source.sourceSpacing,8);
  for(const site of manifest.sites){
   const raw=readFileSync(dir+site.surroundings.file),copy=Buffer.from(raw),city=new HeightField(buffer(readFileSync(dir+site.terrain.file)),site.terrain,manifest);
   assert.equal(raw.length,84480);assert.equal(createHash('sha256').update(raw).digest('hex'),source.sites.find(r=>r.site===site.uid).sha256);
   const field=new SurroundingsField(buffer(raw),site.surroundings,city),data=surroundingsGeometry(field);
   assert.equal(data.positions.length/3,21632);assert.equal(data.indices.length/3,41472);
   let seam=0;
   for(let i=0;i<data.positions.length;i+=3){const [x,y,z]=data.positions.slice(i,i+3);
    assert.ok(Math.abs(x)>=1024||Math.abs(y)>=1024);
    if(Math.max(Math.abs(x),Math.abs(y))===1024){assert.equal(z,Math.fround(city.height(x,y)));seam++;}
   }
   assert.equal(seam,1024);assert.deepEqual(raw,copy);sites++;
  }
 }
 assert.equal(sites,10);
});
test("surrounding triangles cover only the ring without cracks, overlap or reversed faces",()=>{
 const raw=new ArrayBuffer(84480),descriptor={format:'f32-ring-le',size:193,spacing:16,origin:[-1536,-1536],innerHalfExtent:1024};
 const field=new SurroundingsField(raw,descriptor,{height:(x,y)=>x*.01+y*.02}),{positions:p,indices}=surroundingsGeometry(field);
 let area=0;const edges=new Map();
 for(let i=0;i<indices.length;i+=3){
  const ids=Array.from(indices.slice(i,i+3)),v=ids.map(i=>Array.from(p.slice(i*3,i*3+3)));
  const signed=(v[1][0]-v[0][0])*(v[2][1]-v[0][1])-(v[1][1]-v[0][1])*(v[2][0]-v[0][0]);
  assert.ok(signed>0);area+=signed/2;
  const x=v.reduce((s,q)=>s+q[0],0)/3,y=v.reduce((s,q)=>s+q[1],0)/3;assert.ok(Math.abs(x)>1024||Math.abs(y)>1024);
  for(let j=0;j<3;j++){const key=[ids[j],ids[(j+1)%3]].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)||0)+1);}
 }
 assert.equal(area,3072**2-2048**2);assert.ok([...edges.values()].every(n=>n===1||n===2));
 const boundary=[...edges].filter(([k,n])=>n===1);assert.equal(boundary.length,1024+768);
 for(const [key] of boundary){const [a,b]=key.split(':').map(i=>Array.from(p.slice(Number(i)*3,Number(i)*3+3)));
  assert.ok([1024,1536].some(r=>(Math.abs(a[0])===r&&a[0]===b[0])||(Math.abs(a[1])===r&&a[1]===b[1])));
 }
 assert.throws(()=>new SurroundingsField(new ArrayBuffer(4),descriptor,field.city));
 const invalid=raw.slice(0);new DataView(invalid).setFloat32(0,NaN,true);assert.throws(()=>new SurroundingsField(invalid,descriptor,field.city));
});
