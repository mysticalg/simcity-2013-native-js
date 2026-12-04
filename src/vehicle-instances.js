import * as THREE from 'three';
// Original vehicle material inputs and decoded normals; Three.js supplies the
// tangent frame and lighting. Native reflection/interior/wheel passes remain.
export function originalVehicleMaterial(textures,helpers){
 for(const slot of ['0','1','5'])if(!textures?.[slot]?.isTexture)throw Error('Missing original vehicle texture '+slot);
 if(typeof helpers!=='string'||!helpers.includes('scVehicleDiffuse(')||!helpers.includes('scVehicleNormal('))throw Error('Missing recovered vehicle material helpers');
 const material=new THREE.MeshStandardMaterial({map:textures['0'],normalMap:textures['1'],roughness:.7});
 material.userData.originalVehicleInputs=true;
 material.onBeforeCompile=shader=>{
  shader.uniforms.scVehiclePalette={value:textures['5']};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float scVehiclePaint;\nvarying float vScVehiclePaint;').replace('#include <begin_vertex>','#include <begin_vertex>\nvScVehiclePaint=scVehiclePaint;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D scVehiclePalette;\nvarying float vScVehiclePaint;\n'+helpers).replace('#include <map_fragment>','vec4 scDiffuse=texture2D(map,vMapUv);\nvec3 scPaint=texture2D(scVehiclePalette,vec2(vScVehiclePaint,0.0)).rgb;\ndiffuseColor.rgb*=scVehicleDiffuse(scPaint,scDiffuse);').replace('#include <normal_fragment_maps>','vec3 scMapNormal=scVehicleNormal(texture2D(normalMap,vNormalMapUv));\nnormal=normalize(tbn*scMapNormal);');
 };
 material.customProgramCacheKey=()=> 'original-vehicle-v1:'+helpers;
 return material;
}
export class OriginalVehicleInstances{
 constructor(model,materials,capacity=512,onChange=()=>{}){
  if(!Array.isArray(model)||!model.length||!Array.isArray(materials)||materials.length!==model.length||!materials.every(m=>m?.isMaterial)||!Number.isInteger(capacity)||capacity<1||capacity>8192||typeof onChange!=='function')throw Error('Invalid original vehicle instance configuration');
  this.capacity=capacity;this.onChange=onChange;this.group=new THREE.Group();this.group.name='Original vehicle transport poses';this.meshes=[];this.disposed=false;
  this.paint=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<model.length;i++){
   const data=model[i];if(!data.position?.length||data.position.length%3||data.uv?.length!==data.position.length/3*2||!data.indices?.length||data.indices.some(n=>!Number.isInteger(n)||n<0||n>=data.position.length/3))throw Error('Invalid original vehicle mesh');
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));geometry.setIndex(data.indices);
   if(data.normal?.length===data.position.length)geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normal,3));else geometry.computeVertexNormals();
   geometry.setAttribute('scVehiclePaint',this.paint);const mesh=new THREE.InstancedMesh(geometry,materials[i],capacity);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(mesh);this.meshes.push(mesh);
  }
 }
 update(poses){
  if(this.disposed)throw Error('Original vehicle instances were disposed');
  if(!Array.isArray(poses)||poses.length>this.capacity)throw Error('Vehicle pose capacity exceeded');
  for(const pose of poses){const matrix=pose?.matrix;if(!(Array.isArray(matrix)||ArrayBuffer.isView(matrix))||matrix.length!==16||!Array.from(matrix).every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)))||!Number.isFinite(pose.paintCoordinate)||pose.paintCoordinate<0||pose.paintCoordinate>1)throw Error('Missing original vehicle matrix or paint coordinate');}
  let changed=false;
  for(const mesh of this.meshes){if(mesh.count!==poses.length)changed=true;for(let i=0;i<poses.length;i++)for(let j=0;j<16;j++){const n=Math.fround(poses[i].matrix[j]),offset=i*16+j;if(mesh.instanceMatrix.array[offset]!==n){mesh.instanceMatrix.array[offset]=n;changed=true;}}mesh.count=poses.length;}
  for(let i=0;i<poses.length;i++){const value=Math.fround(poses[i].paintCoordinate);if(this.paint.array[i]!==value){this.paint.array[i]=value;changed=true;}}
  if(changed){for(const mesh of this.meshes)mesh.instanceMatrix.needsUpdate=true;this.paint.needsUpdate=true;this.onChange();}return changed;
 }
 dispose(){if(this.disposed)return;for(const mesh of this.meshes){mesh.dispose();mesh.geometry.dispose();}this.group.clear();this.disposed=true;}
}
