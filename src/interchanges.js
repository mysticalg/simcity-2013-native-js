import * as THREE from "three";
import { assetUrl } from "./assets.js";
import { INTERCHANGE_UNIT, interchangeMatrix } from "./interchange-transforms.js";
export class Interchanges {
  constructor(scene){this.group=new THREE.Group();this.group.name="original-city-entry-interchanges";scene.add(this.group);}
  async prepare(units){
    if(!units.some(u=>u.id===INTERCHANGE_UNIT))return;
    if(!this.loading)this.loading=this.load().catch(error=>{this.loading=null;throw error});
    await this.loading;
  }
  async load(){
    const base="./assets/roads/interchanges/";
    const read=async file=>{const r=await fetch(assetUrl(base+file));if(!r.ok)throw Error("Missing original interchange "+file);return r.json()};
    const definition=await read("runtime.json");
    if(definition.format!==1||definition.unit!==INTERCHANGE_UNIT)throw Error("Invalid original interchange definition");
    const [buffer,texture]=await Promise.all([fetch(assetUrl(base+definition.model)).then(r=>{if(!r.ok)throw Error("Missing original interchange mesh");return r.arrayBuffer()}),new THREE.TextureLoader().loadAsync(assetUrl(base+definition.diffuse))]);
    texture.flipY=false;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;
    const {vertices,indices}=definition;
    if(definition.geometryFormat!=="f32-position-normal-uv-u16-index-le"||vertices!==5610||indices!==9663||buffer.byteLength!==vertices*32+indices*2)
      throw Error("Invalid original interchange mesh layout");
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(new Float32Array(buffer,0,vertices*3),3));
    geometry.setAttribute("normal",new THREE.BufferAttribute(new Float32Array(buffer,vertices*12,vertices*3),3));
    geometry.setAttribute("uv",new THREE.BufferAttribute(new Float32Array(buffer,vertices*24,vertices*2),2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer,vertices*32,indices),1));
    this.geometry=geometry;this.material=new THREE.MeshStandardMaterial({map:texture,roughness:1,side:THREE.DoubleSide});
  }
  set(units,seaZ){
    const selected=units.filter(u=>u.id===INTERCHANGE_UNIT);
    if(selected.length&&!this.geometry)throw Error("Original interchange has not loaded");
    const poses=selected.map(u=>interchangeMatrix(u,seaZ));
    for(const mesh of this.group.children)mesh.dispose();
    this.group.clear();
    if(!poses.length)return;
    const mesh=new THREE.InstancedMesh(this.geometry,this.material,poses.length);
    poses.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true;this.group.add(mesh);
  }
}
