import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {RoadProjection} from '../src/road-projection.js';
import {roadSurfaces} from '../src/road-surfaces.js';

test('road projection covers a terrain saddle without buried faces or changed UVs',()=>{
 const height=(x,y)=>100-x*y,projection=new RoadProjection(height,{origin:[0,0]});
 const batch={positions:[0,0,100.16,8,0,100.16,8,8,36.16,0,8,100.16],uv:[0,0,1,0,1,1,0,1],indices:[0,1,2,0,2,3]};
 const unchanged=structuredClone(batch),out=projection.project(batch);
 assert.deepEqual(batch,unchanged);assert.ok(out.indices.length>batch.indices.length);
 const ground=new THREE.BufferGeometry();ground.setAttribute('position',new THREE.Float32BufferAttribute([0,0,100,8,0,100,8,8,36,0,8,100],3));
 ground.setIndex([0,1,3,1,2,3]);
 const mesh=new THREE.Mesh(ground,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,0,-1);let area=0;
 for(let at=0;at<out.indices.length;at+=3){
  const p=out.indices.slice(at,at+3).map(id=>new THREE.Vector3().fromArray(out.positions,id*3));
  const centre=p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1/3);
  ray.set(new THREE.Vector3(centre.x,centre.y,1000),down);const hit=ray.intersectObject(mesh)[0];assert.ok(hit);
  assert.ok(Math.abs(centre.z-hit.point.z-.16)<1e-5,'projected triangle sits above the rendered ground');
  area+=Math.abs((p[1].x-p[0].x)*(p[2].y-p[0].y)-(p[1].y-p[0].y)*(p[2].x-p[0].x))/2;
 }
 assert.ok(Math.abs(area-64)<1e-7,'the original footprint is covered exactly once');
 for(let i=0;i<out.positions.length/3;i++){
  assert.ok(Math.abs(out.uv[i*2]-out.positions[i*3]/8)<1e-7);
  assert.ok(Math.abs(out.uv[i*2+1]-out.positions[i*3+1]/8)<1e-7);
 }
});

test('planar roads keep their geometry and segment caches avoid repeated terrain sampling',()=>{
 const profiles=JSON.parse(readFileSync(new URL('../assets/roads/catalog.json',import.meta.url)));
 let samples=0;const height=(x,y)=>{samples++;return x*.1+y*.2+10},projection=new RoadProjection(height);
 const roads=[{id:0,a:{x:0,y:0},b:{x:64,y:0}},{id:1,a:{x:64,y:0},b:{x:128,y:0}}];
 const baseline=roadSurfaces(roads,profiles,height),first=roadSurfaces(roads,profiles,height,projection);
 assert.deepEqual(first,baseline);assert.equal(projection.splitTriangles,0);assert.equal(projection.misses,2);
 samples=0;assert.deepEqual(roadSurfaces(roads,profiles,height,projection),first);
 assert.equal(samples,0);assert.equal(projection.hits,2);
 roadSurfaces(roads.slice(0,1),profiles,height,projection);assert.equal(projection.cache.size,1);assert.equal(projection.cells.size,0);
 roadSurfaces([],profiles,height,projection);assert.equal(projection.cache.size,0);
 assert.throws(()=>new RoadProjection(height,{spacing:0}));
});

test('mirrored original ribbon windings retain separate normals after projection',()=>{
 const quad=[0,0,100.16,8,0,100.16,8,8,36.16,0,8,100.16],uv=[0,0,1,0,1,1,0,1];
 const out=new RoadProjection((x,y)=>100-x*y,{origin:[0,0]}).project({positions:[...quad,...quad],uv:[...uv,...uv],indices:[0,1,2,0,2,3,4,6,5,4,7,6]});
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(out.positions,3));geometry.setIndex(out.indices);geometry.computeVertexNormals();
 const normal=geometry.attributes.normal;
 for(let i=0;i<normal.count;i++)assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.99,'opposite normals must not cancel');
});
