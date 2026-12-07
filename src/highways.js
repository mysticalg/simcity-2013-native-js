import * as THREE from "three";
import {assetUrl} from "./assets.js";
import {FREEWAY_ENTRY,hasRegionalPath,regionalPathGeometry} from "./highway-geometry.js";
export class RegionalPaths {
  constructor(scene,roadMaterials,{entry=FREEWAY_ENTRY,resource="highways",name="original-regional-freeways",includeCity=false}={}){this.entry=entry;this.resource=resource;this.includeCity=includeCity;this.group=new THREE.Group();this.group.name=name;scene.add(this.group);this.roadMaterials=roadMaterials;this.materials=new Map();this.cache=new Map();this.cacheHits=0;this.cacheMisses=0;}
  async prepare(records,origin){
    if(!hasRegionalPath(records,origin,this.entry))return;
    if(!this.loading)this.loading=this.load().catch(error=>{this.loading=null;throw error});
    await this.loading;
  }
  async load(){
    const response=await fetch(assetUrl("./assets/roads/"+this.resource+"/runtime.json"));if(!response.ok)throw Error("Missing original regional path appearance");
    const definition=await response.json();
    if(definition.format!==1||definition.entry!==this.entry)throw Error("Invalid original regional path appearance");
    for(const [id,descriptor] of Object.entries(definition.textures)){
      const existing=this.roadMaterials().get(id)?.map;
      const texture=existing?existing.clone():await new THREE.TextureLoader().loadAsync(assetUrl("./assets/roads/"+descriptor.file));
      texture.flipY=false;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;
      this.materials.set(id,new THREE.MeshStandardMaterial({map:texture,roughness:1,alphaTest:.5,side:THREE.DoubleSide}));
    }
    this.definition=definition;
  }
  set(records,origin,seaZ,layoutKey){
    const relevant=hasRegionalPath(records,origin,this.entry);
    if(relevant&&!this.definition)throw Error("Original regional path appearance has not loaded");
    if(typeof layoutKey!=="string"||!layoutKey)throw Error("Missing original regional path layout identity");
    let batches=this.cache.get(layoutKey);
    if(batches){this.cacheHits++;}else{
      this.cacheMisses++;batches=relevant?regionalPathGeometry(records,origin,seaZ,this.definition,{includeCity:this.includeCity}):new Map();
      for(const batch of batches.values()){
        batch.positions=new Float32Array(batch.positions);batch.uv=new Float32Array(batch.uv);
        batch.indices=batch.positions.length/3<=65535?new Uint16Array(batch.indices):new Uint32Array(batch.indices);
      }
      this.cache.set(layoutKey,batches);
      // Ten shipped layouts share all public-region instances. Bound scratch
      // retention even if future templates introduce more original layouts.
      if(this.cache.size>10)this.cache.delete(this.cache.keys().next().value);
    }
    for(const mesh of this.group.children)mesh.geometry.dispose();this.group.clear();
    for(const [texture,batch] of batches){
      const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(batch.positions,3));
      geometry.setAttribute("uv",new THREE.BufferAttribute(batch.uv,2));geometry.setIndex(new THREE.BufferAttribute(batch.indices,1));geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const mesh=new THREE.Mesh(geometry,this.materials.get(texture));mesh.castShadow=mesh.receiveShadow=true;this.group.add(mesh);
    }
  }
}

export { RegionalPaths as RegionalHighways };
