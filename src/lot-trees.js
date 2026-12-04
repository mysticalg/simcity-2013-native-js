import * as THREE from "three";
import { assetUrl } from "./assets.js";
import { treeInstances } from "./tree-transforms.js";

export class LotTrees {
  constructor(scene,changed){
    this.group=new THREE.Group();this.group.name="Original lot trees";scene.add(this.group);
    this.changed=changed;this.models=new Map();this.pending=new Map();this.generation=0;
  }
  invalidate(){this.key=null;}
  async definitions(){
    if(!this.loading)this.loading=(async()=>{
      const response=await fetch(assetUrl("./assets/props/trees/runtime.json"));
      if(!response.ok)throw Error("Original lot tree table could not load");
      this.data=await response.json();
      if(this.data.format!==1)throw Error("Unsupported lot tree data");
      this.generation++;this.changed();
    })().catch(error=>console.error(error));
    return this.loading;
  }
  load(id){
    if(this.models.has(id)||this.pending.has(id))return;
    const definition=this.data.models[id];
    this.pending.set(id,(async()=>{
      const [response,map]=await Promise.all([fetch(assetUrl("./assets/"+definition.mesh)),new THREE.TextureLoader().loadAsync(assetUrl("./assets/"+definition.texture))]);
      if(!response.ok)throw Error("Original tree mesh could not load");
      const mesh=await response.json(),geometry=new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(mesh.position,3));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(mesh.uv,2));
      geometry.setIndex(mesh.indices);
      if(mesh.normal.length===mesh.position.length)geometry.setAttribute("normal",new THREE.Float32BufferAttribute(mesh.normal,3));
      else geometry.computeVertexNormals();
      geometry.computeBoundingSphere();map.colorSpace=THREE.SRGBColorSpace;map.flipY=true;
      // Original tree UVs store negative V; their native sampler wraps.
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      const material=new THREE.MeshStandardMaterial({map,alphaTest:.5,side:THREE.DoubleSide,roughness:1});
      this.models.set(id,{geometry,material});this.generation++;this.changed();
    })().catch(error=>console.error(error)));
  }
  sync(city,terrain){
    // No foliage requests for menus, empty cities, or unrelated building lots.
    if(!this.data&&city.lots.some(l=>l.grown&&["power","water"].includes(l.category)))void this.definitions();
    const key=JSON.stringify([this.generation,city.lots.map(l=>[l.asset,l.grown,l.abandoned,l.x,l.y,l.angle])]);
    if(this.key===key)return;this.key=key;
    for(const mesh of this.group.children)mesh.dispose();
    this.group.clear();
    if(!this.data)return;
    for(const [id,matrices] of treeInstances(city,this.data,terrain)){
      const template=this.models.get(id);
      if(!template){this.load(id);continue;}
      const mesh=new THREE.InstancedMesh(template.geometry,template.material,matrices.length);
      matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
      mesh.userData.originalTree=id;mesh.receiveShadow=true;this.group.add(mesh);
    }
  }
}
