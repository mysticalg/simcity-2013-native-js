import * as THREE from 'three';
import {bootstrapRoadData,BOOTSTRAP_AVENUE_ENTRIES} from './terrain.js';
import {regionalPathGeometry} from './highway-geometry.js';
const entries=new Set(BOOTSTRAP_AVENUE_ENTRIES);
const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
function split(p,t){const a=lerp(p[0],p[1],t),b=lerp(p[1],p[2],t),c=lerp(p[2],p[3],t),d=lerp(a,b,t),e=lerp(b,c,t),f=lerp(d,e,t);return [[p[0],a,d,f],[f,e,c,p[3]]];}
function interval(controls,start,end){let p=controls.map(p=>[...p]);if(end<1)p=split(p,end)[0];if(start>0)p=split(p,start/end)[1];return p;}

// Original city files contain the approach avenues outside the buildable
// square too. Bootstrap saves retain only complete inside sample chords.
// Render the exact complementary source-curve intervals, including the
// crossing remainder, without changing those saved roads or their IDs.
export function authoredCityRegionConnections(curves){
 const {sources}=bootstrapRoadData(curves),covered=new Map();
 for(const source of sources){if(!covered.has(source.curveIndex))covered.set(source.curveIndex,[]);covered.get(source.curveIndex).push(source.range);}
 const result=[];
 for(const[curveIndex,curve]of curves.entries()){
  if(!entries.has(curve.entryId))continue;
  let start=0;const append=end=>{if(end>start){result.push({...curve,controls:interval(curve.controls,start,end),sourceCurve:curveIndex,sourceRange:[start,end]});}start=end;};
  for(const range of covered.get(curveIndex)??[]){append(range[0]);start=range[1];}
  append(1);
 }
 return result;
}

export class OriginalCityRegionConnections{
 constructor(scene,materials){this.materials=materials;this.cache=new Map();this.group=new THREE.Group();this.group.name='original-city-region-approach-avenues';scene.add(this.group);}
 set(curves,seaZ,catalog,key){
  if(typeof key!=='string'||!key||!Number.isFinite(seaZ)||typeof this.materials!=='function')throw Error('Original city connection layout required');
  let batches=this.cache.get(key);
  if(!batches){
   const connections=authoredCityRegionConnections(curves);batches=new Map();
   for(const entry of BOOTSTRAP_AVENUE_ENTRIES){
    const profile=catalog?.paths[entry.toString(16)];if(!profile?.ribbons?.length)throw Error('Original avenue connection profile missing');
    const definition={format:1,entry,ribbons:profile.ribbons,sweeps:[],models:{}};
    for(const[texture,source]of regionalPathGeometry(connections,[0,0],seaZ,definition,{includeCity:true})){
     const target=batches.get(texture)??{positions:[],uv:[],indices:[]},offset=target.positions.length/3;
     for(const n of source.positions)target.positions.push(n);for(const n of source.uv)target.uv.push(n);for(const n of source.indices)target.indices.push(n+offset);batches.set(texture,target);
    }
   }
   for(const batch of batches.values()){batch.positions=new Float32Array(batch.positions);batch.uv=new Float32Array(batch.uv);batch.indices=batch.positions.length/3<=65535?new Uint16Array(batch.indices):new Uint32Array(batch.indices);}
   this.cache.set(key,batches);if(this.cache.size>10)this.cache.delete(this.cache.keys().next().value);
  }
  for(const mesh of this.group.children)mesh.geometry.dispose();this.group.clear();
  for(const[texture,batch]of batches){
   const material=this.materials().get(texture);if(!material)throw Error('Original avenue connection material missing');
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(batch.positions,3));geometry.setAttribute('uv',new THREE.BufferAttribute(batch.uv,2));geometry.setIndex(new THREE.BufferAttribute(batch.indices,1));geometry.computeVertexNormals();geometry.computeBoundingSphere();
   const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;this.group.add(mesh);
  }
 }
}
