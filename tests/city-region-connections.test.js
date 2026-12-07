import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {authoredCityRegionConnections,OriginalCityRegionConnections} from '../src/city-region-connections.js';
import {bootstrapRoadData,BOOTSTRAP_AVENUE_ENTRIES} from '../src/terrain.js';
import {clipHighwayTriangle,regionalPathGeometry} from '../src/highway-geometry.js';
const json=path=>JSON.parse(readFileSync(path)),catalog=json('assets/roads/catalog.json');
const point=(p,t)=>p[0].map((_,axis)=>(1-t)**3*p[0][axis]+3*(1-t)**2*t*p[1][axis]+3*(1-t)*t*t*p[2][axis]+t**3*p[3][axis]);
function layouts(){return ['cape-trinity','sunrunner-bay','whitewater-valley'].flatMap(folder=>{const base='assets/regions/'+folder+'/',manifest=json(base+'region.json');return manifest.sites.map(site=>({key:folder+':'+site.uid,site,manifest,curves:json(base+site.paths).curves}));});}

test('all ten original layouts partition approach curves into unchanged saved chords and exact complementary display intervals',()=>{
 let count=0;
 for(const layout of layouts()){
  const before=structuredClone(layout.curves),boot=bootstrapRoadData(layout.curves),extra=authoredCityRegionConnections(layout.curves);
  for(const[index,curve]of layout.curves.entries()){
   if(!BOOTSTRAP_AVENUE_ENTRIES.includes(curve.entryId))continue;
   const covered=boot.sources.filter(source=>source.curveIndex===index).map(source=>source.range),uncovered=extra.filter(source=>source.sourceCurve===index);
   const intervals=[...covered,...uncovered.map(source=>source.sourceRange)].sort((a,b)=>a[0]-b[0]);let end=0;
   for(const range of intervals){assert.equal(range[0],end,layout.key);end=range[1];}assert.equal(end,1);
   for(const source of uncovered){const[start,end]=source.sourceRange;for(const t of [0,.25,.5,.75,1]){const expected=point(curve.controls,start+(end-start)*t),actual=point(source.controls,t);for(let axis=0;axis<3;axis++)assert.ok(Math.abs(actual[axis]-expected[axis])<1e-8,layout.key);}}
  }
  assert.deepEqual(layout.curves,before);assert.deepEqual(bootstrapRoadData(layout.curves),boot);count++;
 }
 assert.equal(count,10);
});

test('Trinity Point retains both original road approaches across the boundary, including the formerly dropped crossing remainder',()=>{
 const {curves}=layouts()[0],extra=authoredCityRegionConnections(curves).filter(curve=>curve.entryId===0x173e62c1);
 assert.equal(extra.length,2);
 const boot=bootstrapRoadData(curves);
 for(const curve of extra){assert.ok(Math.max(...curve.controls[0].slice(0,2).map(Math.abs))>1024);assert.ok(Math.max(...curve.controls[3].slice(0,2).map(Math.abs))<=1024);assert.equal(curve.sourceRange[0],0);assert.ok(curve.sourceRange[1]<1);const index=boot.sources.findIndex(source=>source.curveIndex===curve.sourceCurve);assert.equal(curve.sourceRange[1],boot.sources[index].range[0]);assert.ok(Math.hypot(curve.controls[3][0]-boot.roads[index].a.x,curve.controls[3][1]-boot.roads[index].a.y)<1e-8);}
});

test('the full original rail geometry preserves the genuine Trinity Point city-side tracks instead of clipping them away',()=>{
 const layout=layouts()[0],rail=json('assets/roads/railways/runtime.json'),before=structuredClone(layout.curves);
 const ring=regionalPathGeometry(layout.curves,[0,0],layout.manifest.seaZ,rail),whole=regionalPathGeometry(layout.curves,[0,0],layout.manifest.seaZ,rail,{includeCity:true});
 const inside=batches=>[...batches.values()].reduce((count,batch)=>count+batch.positions.filter((value,index)=>index%3===0&&Math.abs(value)<1023.99&&Math.abs(batch.positions[index+1])<1023.99).length,0);
 assert.equal(inside(ring),0);assert.ok(inside(whole)>0);assert.deepEqual(layout.curves,before);
 const triangle=[[0,0,0,0,0],[20,0,0,1,0],[0,20,0,0,1]];assert.deepEqual(clipHighwayTriangle(triangle),[]);assert.deepEqual(clipHighwayTriangle(triangle,{includeCity:true}),[triangle]);
});

test('approach scene geometry uses original shared road materials, bounded cached storage and no city-state or source edits',()=>{
 const layout=layouts()[0],before=structuredClone(layout.curves),materials=new Map(Object.values(catalog.paths).flatMap(profile=>profile.ribbons.map(ribbon=>[ribbon.texture,new THREE.MeshBasicMaterial()]))),scene=new THREE.Scene(),view=new OriginalCityRegionConnections(scene,()=>materials);
 view.set(layout.curves,layout.manifest.seaZ,catalog,layout.key);assert.ok(view.group.children.length);
 for(const mesh of view.group.children){assert.ok([...materials.values()].includes(mesh.material));const p=mesh.geometry.attributes.position.array;assert.ok([...p].every(Number.isFinite));for(let i=0;i<p.length;i+=3)assert.ok(Math.abs(p[i])<=1536.001&&Math.abs(p[i+1])<=1536.001);}
 const positions=view.group.children[0].geometry.attributes.position.array;view.set(layout.curves,layout.manifest.seaZ,catalog,layout.key);assert.equal(view.group.children[0].geometry.attributes.position.array,positions);assert.equal(view.cache.size,1);assert.deepEqual(layout.curves,before);
});
