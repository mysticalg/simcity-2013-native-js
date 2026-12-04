import * as THREE from "three";
import {assetUrl} from "./assets.js";
import {unitPlacementMatrix} from "./unit-transforms.js";

export function axisMaterial(material,source,phase,depth=false){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);shader.uniforms.scAxisTimes=phase;
    shader.vertexShader=shader.vertexShader.replace("#include <common>",
      "#include <common>\nattribute vec4 scAxisAnim;attribute vec4 scCenterAngle;uniform vec4 scAxisTimes;\n"+source);
    if(depth)shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvec3 scDummyNormal=vec3(0.0),scDummyTangent=vec3(0.0);animMorphRot(scAxisAnim,scCenterAngle,transformed,scDummyNormal,scDummyTangent,scAxisTimes);");
    else shader.vertexShader=shader.vertexShader.replace("#include <beginnormal_vertex>",
      "#include <beginnormal_vertex>\nvec3 scAnimatedPosition=position;vec3 scDummyTangent=vec3(0.0);animMorphRot(scAxisAnim,scCenterAngle,scAnimatedPosition,objectNormal,scDummyTangent,scAxisTimes);")
      .replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed=scAnimatedPosition;");
  };
  material.customProgramCacheKey=()=>key+"-native-axis-v1";
}

export class WindRotors {
  constructor(scene,catalog,makeMaterial,changed){
    this.group=new THREE.Group();this.group.name="Original turbine upper assemblies";scene.add(this.group);
    this.catalog=catalog;this.makeMaterial=makeMaterial;this.changed=changed;
    this.phase={value:new THREE.Vector4(0,0,0,0)};
  }
  invalidate(){this.key=null;}
  async load(){
    if(!this.loading)this.loading=(async()=>{
      const response=await fetch(assetUrl("./assets/animations/wind-turbine-runtime.json"));
      if(!response.ok)throw Error("Native rotor definition could not load");
      this.data=await response.json();if(this.data.format!==1)throw Error("Unsupported native rotor definition");
      const [model,source]=await Promise.all([fetch(assetUrl("./assets/"+this.data.model)).then(r=>{if(!r.ok)throw Error("Native rotor model could not load");return r.json()}),fetch(assetUrl("./assets/"+this.data.shader)).then(r=>{if(!r.ok)throw Error("Native axis shader could not load");return r.text()})]);
      if(model.length!==1)throw Error("Unsupported native rotor mesh count");
      const m=model[0],g=new THREE.BufferGeometry();
      for(const [name,values,size] of [["position",m.position,3],["normal",m.normal,3],["uv",m.uv,2],
        ["scTop",m.topuv,2],["scColumn",m.columns,1],["scAxisAnim",m.axisAnim,4],["scCenterAngle",m.centerAngle,4]])
        g.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
      g.setIndex(m.indices);g.computeBoundingBox();
      // Include the complete rotation envelope of this source model's moving vertices.
      const envelope=g.boundingBox.clone(),point=new THREE.Vector3(),pivot=new THREE.Vector3(),extent=new THREE.Vector3();
      for(let i=0;i<m.position.length/3;i++){
        const axis=m.axisAnim.slice(i*4,i*4+3).map(value=>value/127-1);
        if(axis.reduce((sum,value)=>sum+value*value,0)<.5)continue;
        point.fromArray(m.position,i*3);pivot.fromArray(m.centerAngle,i*4).multiplyScalar(1/64);
        const radius=point.distanceTo(pivot);extent.setScalar(radius);
        envelope.expandByPoint(pivot.clone().sub(extent));envelope.expandByPoint(pivot.clone().add(extent));
      }
      g.boundingSphere=envelope.getBoundingSphere(new THREE.Sphere());
      const material=await this.makeMaterial(m.textures);
      axisMaterial(material,source,this.phase);
      const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
      axisMaterial(depth,source,this.phase,true);
      this.template={geometry:g,material,depth};this.key=null;this.changed();
    })().catch(error=>console.error(error));
    return this.loading;
  }
  setPhase(values){
    if(!Array.isArray(values)||values.length!==4||!values.every(v=>Number.isFinite(Math.fround(v))))
      throw Error("Invalid native rotor phase");
    const rounded=values.map(Math.fround);
    if(rounded.every((value,index)=>value===this.phase.value.getComponent(index)))return;
    this.phase.value.set(...rounded);this.changed();
  }
  sync(city,terrain,secondary){
    const target="d552c1f3-5dc95780",matrices=[];
    for(const lot of city.lots){
      if(!lot.grown||lot.abandoned)continue;
      const children=(secondary.get(lot.asset)??[]).filter(child=>child.asset===target);
      if(lot.asset!==target&&!children.length)continue;
      const world=new THREE.Matrix4().makeRotationZ(lot.angle||0);
      world.setPosition(lot.x,lot.y,(terrain?.height(lot.x,lot.y)||0)+.15);
      if(lot.asset===target)matrices.push(world.clone().multiply(unitPlacementMatrix(city.asset(lot))));
      for(const child of children)matrices.push(world.clone().multiply(new THREE.Matrix4().fromArray(child.matrix)));
    }
    if(matrices.length&&!this.template)void this.load();
    const key=JSON.stringify([!!this.template,matrices.map(m=>m.elements)]);
    if(this.key===key)return;this.key=key;
    for(const mesh of this.group.children)mesh.dispose();this.group.clear();
    if(!this.template||!matrices.length)return;
    const t=this.template,mesh=new THREE.InstancedMesh(t.geometry,t.material,matrices.length);
    matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));mesh.instanceMatrix.needsUpdate=true;
    mesh.customDepthMaterial=t.depth;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();
    mesh.userData.nativeRotor=true;this.group.add(mesh);
  }
}
