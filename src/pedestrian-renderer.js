import * as THREE from 'three';
import {OriginalPedestrianPose} from './pedestrian-pose.js';
import {originalPedestrianMaterial} from './pedestrian-material.js';
import {nativePedestrianOptionTable,nativeSelectPedestrianAppearance} from './pedestrian-appearance-selection.js';
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));
// Source model table0082fb10 supports three animated bodies and twenty heads.
// Ordinary crowds ultimately use its same parts through native impostors; this
// initial browser consumer renders the actual composite parts, not stand-ins.
// It only consumes already-owned scene outputs. No journeys/actors are created.
export class OriginalPedestrianRenderer{
 constructor({assetUrl,onChange=()=>{},onError=error=>console.error(error),capacity=1024}={}){
  if(typeof assetUrl!=='function'||!Number.isInteger(capacity)||capacity<1||capacity>8192)throw Error('Original pedestrian renderer asset URL and capacity required');
  this.assetUrl=assetUrl;this.onChange=onChange;this.onError=onError;this.capacity=capacity;this.group=new THREE.Group();this.group.name='Original animated Sim body and head parts';this.batches=new Map();this.resources=[];this.disposed=false;
 }
 async load(){
  if(this.loading)return this.loading;
  this.loading=(async()=>{
   const base='./assets/pedestrians/',read=async file=>{const response=await fetch(this.assetUrl(base+file));if(!response.ok)throw Error('Original Sim resource unavailable: '+file);return response.json();};
   const catalog=await read('catalog.json');if(catalog.format!==1||catalog.handler!=='e7565405'||catalog.impostorClass.parts.length!==29)throw Error('Original pedestrian catalogue required');
   const textures=new Map(),loader=new THREE.TextureLoader();
   const texture=async descriptor=>{
    if(!descriptor)return null;if(!textures.has(descriptor.file))textures.set(descriptor.file,loader.loadAsync(this.assetUrl(base+descriptor.file)).then(value=>{value.flipY=false;value.wrapS=value.wrapT=THREE.RepeatWrapping;value.magFilter=value.minFilter=THREE.NearestFilter;value.generateMipmaps=false;this.resources.push(value);return value;},()=>{throw Error('Original Sim texture unavailable: '+descriptor.file);}));return textures.get(descriptor.file);
   };
   const [models,body,clothes]=await Promise.all([Promise.all(Object.entries(catalog.models).map(async([id,row])=>[id,await read(row.file)])),texture(catalog.palettes.body),texture(catalog.palettes.clothes)]);
   body.colorSpace=clothes.colorSpace=THREE.SRGBColorSpace;body.wrapS=body.wrapT=clothes.wrapS=clothes.wrapT=THREE.ClampToEdgeWrapping;body.magFilter=body.minFilter=clothes.magFilter=clothes.minFilter=THREE.LinearFilter;
   this.models=new Map(models);this.modelTextures=new Map(await Promise.all(models.map(async([id,value])=>[id,{source:await texture(value.sourceTexture),normal:await texture(value.normalTexture)}])));
   this.catalog=catalog;this.palettes={body,clothes};this.options=new Map(Object.entries(catalog.appearances).map(([id,row])=>[id,nativePedestrianOptionTable(row.properties)]));
   if(this.disposed){this.release();return;}
   this.ready=true;if(this.latest)this.update(...this.latest);this.onChange();
  })().catch(error=>{this.failed=error;this.onError(error);throw error;});
  return this.loading;
 }
 selection(transportId,frame){
  const definition=this.catalog?.transports[transportId];if(!definition)throw Error('Original pedestrian transport appearance unavailable');
  return nativeSelectPedestrianAppearance(this.options.get(definition.appearance),frame,{idleSpeedSquaredThreshold:this.catalog.runtime.idleSpeedSquaredThreshold});
 }
 batch(partIndex){
  if(this.batches.has(partIndex))return this.batches.get(partIndex);
  const part=this.catalog.impostorClass.parts[partIndex],model=this.models.get(part.model),maps=this.modelTextures.get(part.model);
  if(!model||model.meshes.length!==1)throw Error('Original Sim part mesh binding required');
  const source=model.meshes[0],geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(source.position,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(source.normal,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(source.uv,2));geometry.setIndex(source.indices);
  const palette=new THREE.InstancedBufferAttribute(new Float32Array(this.capacity*2),2);palette.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('nativePalette',palette);
  const material=originalPedestrianMaterial(maps.source,maps.normal,this.palettes.body,this.palettes.clothes),mesh=new THREE.InstancedMesh(geometry,material,this.capacity);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.group.add(mesh);
  const value={part,model,source,geometry,palette,material,mesh,pose:model.skeleton?new OriginalPedestrianPose(model):null,lastTime:NaN};this.batches.set(partIndex,value);return value;
 }
 update(state,camera,animationClock){
  if(this.disposed)throw Error('Original pedestrian renderer was disposed');
  const records=state?.outputs??[];if(!Array.isArray(records)||records.length>this.capacity)throw Error('Original pedestrian scene output capacity exceeded');
  this.latest=[state,camera,animationClock];if(!records.length){this.clear();return false;}
  if(!finite(animationClock)||animationClock<0)throw Error('Explicit pedestrian visual animation clock required');
  if(!this.ready){if(!this.loading)this.load().catch(()=>{});return false;}
  const outputs=[],ids=new Set();
  for(const record of records){
   if(ids.has(record.id)||record.id===undefined||!(Array.isArray(record.matrix)||ArrayBuffer.isView(record.matrix))||record.matrix.length!==16||!Array.from(record.matrix).every(finite)||!Number.isInteger(record.simInfo)||record.simInfo<0||record.simInfo>0xffffffff)throw Error('Owned native pedestrian identity, matrix and palette output required');ids.add(record.id);
   const flags=typeof record.modelFlag==='bigint'?record.modelFlag:typeof record.modelFlag==='string'&&/^[0-9a-f]{16}$/i.test(record.modelFlag)?BigInt('0x'+record.modelFlag):null;
   if(flags===null||flags<0n||flags>>29n)throw Error('Original pedestrian part mask required');
   const parts=Array.from({length:29},(_,i)=>i).filter(i=>(flags&(1n<<BigInt(i)))!==0n),bodies=parts.filter(i=>i<9),heads=parts.filter(i=>i>=9);
   if(bodies.length!==1||heads.length!==1)throw Error('Current native common Sim requires one original body and head');
   outputs.push({record,body:bodies[0],head:heads[0]});
  }
  const buckets=new Map();
  for(const output of outputs){
   const {record,body,head}=output,bodyBatch=this.batch(body),time=animationClock*bodyBatch.part.timeScale;
   if(bodyBatch.lastTime!==time){
    bodyBatch.pose.sample(bodyBatch.part.animation,time);bodyBatch.pose.deform(bodyBatch.source,bodyBatch.geometry.attributes.position.array,bodyBatch.geometry.attributes.normal.array);bodyBatch.geometry.attributes.position.needsUpdate=bodyBatch.geometry.attributes.normal.needsUpdate=true;bodyBatch.lastTime=time;
   }
   const offset=bodyBatch.pose.attachment(bodyBatch.part.attachment),bodyMatrix=new THREE.Matrix4().fromArray(record.matrix),headMatrix=bodyMatrix.clone().multiply(new THREE.Matrix4().makeTranslation(offset.x,offset.y,offset.z));
   for(const[index,matrix]of [[body,bodyMatrix],[head,headMatrix]]){const rows=buckets.get(index)??[];rows.push({matrix,palette:[((record.simInfo>>>16)&255)/255,((record.simInfo>>>8)&255)/255]});buckets.set(index,rows);}
  }
  for(const[index,rows]of buckets){const batch=this.batch(index);for(let i=0;i<rows.length;i++){batch.mesh.setMatrixAt(i,rows[i].matrix);batch.palette.setXY(i,...rows[i].palette);}batch.mesh.count=rows.length;batch.mesh.instanceMatrix.needsUpdate=batch.palette.needsUpdate=true;}
  for(const[index,batch]of this.batches)if(!buckets.has(index))batch.mesh.count=0;
  return true;
 }
 clear(){this.latest=null;for(const batch of this.batches.values())batch.mesh.count=0;}
 release(){for(const batch of this.batches.values()){batch.geometry.dispose();batch.material.dispose();batch.mesh.dispose();}this.batches.clear();for(const texture of this.resources)texture.dispose();this.resources=[];this.group.clear();}
 dispose(){if(this.disposed)return;this.disposed=true;this.latest=null;this.release();}
}
