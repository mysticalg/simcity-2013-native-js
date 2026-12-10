import * as THREE from 'three';
import {OriginalVehicleAppearanceBatches} from './vehicle-appearance-batches.js';
import {originalVehicleMaterial} from './vehicle-instances.js';
import {nativeVehicleVisitSceneFrames} from './vehicle-scene-frame.js';
import {nativeVehicleSceneMatrix} from './vehicle-scene-matrix.js';
import {nativeVehicleHeightScaleState,nativeVehicleLoadHeightScale,nativeVehicleLatchHeightScaleBase,nativeVehicleUpdateHeightScale} from './vehicle-height-scale.js';
import * as capture from './vehicle-render-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vec=value=>Array.isArray(value)&&value.length===3&&value.every(finite);
const cameraVector=value=>value?.isVector3?value.toArray():value;
const immigrantEntries=new Set(['31ed442d','31ed442e','31ed442f','23f3e9e6','23f3e9e5','23f3e9e4','35f1c7a7','35f1c7a4','35f1c7a5']);
const constructionEntries=new Set(['87aa975c','87aa975d','87aa975e']);
const residentialReturnEntries=new Set(['3271b8c8','3271b8c9','3271b8ca']);
// These aliases were checked against all nine original inherited model and
// transform tables by recover_immigration_car_assets.py. The caller supplies
// the real scene appearance identity; carried resources are never inferred.
export function nativeCarAppearanceAssetPaths(identity){
 const fields=typeof identity==='string'?identity.toLowerCase().split(':'):[];
 if(fields.length===3){if(fields.shift()!=='00b1b104')throw Error('Unsupported original car appearance type');}
 if(fields.length!==2)throw Error('Original car appearance identity required');
 const [group,key]=fields;
 if((group==='40e0c600'||group==='40e1c600')&&key==='66b91bdf'||group==='40e02d00'&&key==='dc01b946')return{assetBase:'./assets/traffic/',catalogFile:'catalog.json'};
 if((group==='40e0c600'||group==='40e1c600')&&immigrantEntries.has(key))return{assetBase:'./assets/traffic/immigration/',catalogFile:'transport-catalog.json'};
 if((group==='40e0c600'||group==='40e1c600')&&constructionEntries.has(key))return{assetBase:`./assets/traffic/construction/${key}/`,catalogFile:'transport-catalog.json'};
 if((group==='40e0c600'||group==='40e1c600')&&residentialReturnEntries.has(key))return{assetBase:'./assets/traffic/residential-return/',catalogFile:'transport-catalog.json'};
 if(group==='40e0c100'&&key==='a9ecede4')return{assetBase:'./assets/traffic/immigration/',catalogFile:'carried-resource-catalog.json'};
 throw Error('Original car appearance assets not admitted: '+identity);
}

// Complete007290a0 over an existing canonical actor (flags+40,controlByte+1d4).
// The source get-or-create interface is intentionally not invoked by rendering:
// normal live actors must already belong to their simulation owner.
export function nativeCarRenderPredicate(actor){
 if(!word(actor?.flags)||!Number.isInteger(actor.controlByte)||actor.controlByte<0||actor.controlByte>255)throw Error('Existing original car actor flags/controlByte required');
 if((actor.controlByte&0x10)&&(actor.flags&1))return true;
 actor.controlByte=actor.flags&1?actor.controlByte|0x10:actor.controlByte&0xef;
 return false;
}
function initialAppearance(definition){
 const properties=definition?.properties;
 if(!properties||typeof definition.heightScaleEnabled!=='boolean')throw Error('Original car transform properties required');
 const frame={flags:0,revision:0,position:[...capture.appearanceInitialPosition],rotation:[...capture.appearanceInitialRotation],scale:1},scale=properties['00fba611'],position=properties['00fba610'];
 if(scale!==null){if(scale?.type!==13||!finite(scale.value))throw Error('Original appearance Float scale required');frame.scale=f(scale.value);frame.revision++;}
 if(position!==null){if(!vec(position?.value))throw Error('Original appearance Vector3 position required');frame.position=position.value.map(n=>f(f(n)*frame.scale));frame.flags|=4;frame.revision++;}
 // This real generic-car appearance has no Euler override. Do not fabricate
 // the separate4295f0 Euler branch for an unrelated replacement definition.
 if(properties['00fba613']!==null)throw Error('Unsupported original car Euler override');
 return frame;
}

// Production render consumer for genuinely owned ordinary-car common/visual
// records. It owns no journey clocks, routing, departures, actors or random
// draws. The caller supplies the actual per-entry visible list and scene rows.
export class OriginalCarRenderer{
 constructor(catalog,inputs,models,materials,{capacity=512,onChange=()=>{},ownedTextures=[],ownedMaterials=[]}={}){
  const transform=catalog?.transform??inputs?.genericCarTransform;
  if(inputs?.runtime?.sourceReceiptSha256!==capture.nativeVehicleRuntimeSource.sourceReceiptSha256||catalog?.appearance!==transform?.appearance||(catalog?.transform&&catalog.sourceCodeSha256!==inputs.sourceCodeSha256)||!finite(inputs?.lod?.default?.lodBase)||!finite(inputs?.lod?.default?.visibilityScale)||!finite(inputs?.lod?.viewInitialFactor))throw Error('Matching original car assets, configuration and captured runtime required');
  this.catalog=catalog;this.inputs=inputs;this.transform=transform;this.baseAppearance=initialAppearance(transform);this.resetHeight();this.batches=new OriginalVehicleAppearanceBatches(catalog,models,materials,capacity,onChange);this.group=this.batches.group;this.group.name='Original live ordinary cars';this.capacity=capacity;this.owner=null;this.disposed=false;this.ownedTextures=new Set(ownedTextures);this.ownedMaterials=new Set(ownedMaterials);this.outputs=[];this.visualLatches=new Map();
  this.runtime={zeroDirectionReference:capture.vehicleSceneZeroReference,defaultRotation:capture.vehicleSceneNullRotation,sceneInitialPosition:capture.vehicleSceneInitialPosition,sceneInitialRotation:capture.vehicleSceneInitialRotation};
  this.stats={submitted:0,rendered:0,modelCounts:models.map(()=>0),heightScale:1};
 }
 resetHeight(){
  this.height=nativeVehicleHeightScaleState();const properties=this.inputs.heightScale?.properties;
  if(!properties)throw Error('Original camera-height scale properties required');
  nativeVehicleLoadHeightScale(this.height,id=>properties[id.toString(16).padStart(8,'0')]??null);
 }
 static async load({assetUrl=path=>new URL(path,new URL('../',import.meta.url)).href,appearanceKey=null,assetBase='./assets/traffic/',catalogFile='catalog.json',capacity=512,onChange=()=>{},fetchImpl=globalThis.fetch,textureLoader=new THREE.TextureLoader()}={}){
  if(typeof assetUrl!=='function'||typeof fetchImpl!=='function'||typeof textureLoader?.loadAsync!=='function')throw Error('Original car asset URL/fetch/texture providers required');
  if(appearanceKey!==null)({assetBase,catalogFile}=nativeCarAppearanceAssetPaths(appearanceKey));
  if(typeof assetBase!=='string'||!assetBase.endsWith('/')||typeof catalogFile!=='string')throw Error('Explicit original car appearance asset paths required');
  const url=file=>assetUrl(assetBase+file),read=async(file,kind='json',shared=false)=>{const response=await fetchImpl(shared?assetUrl('./assets/traffic/'+file):url(file));if(!response.ok)throw Error('Original car asset failed '+file+' ('+response.status+')');return response[kind]();};
  const [catalog,inputs,helpers]=await Promise.all([read(catalogFile),read('render-inputs.json','json',true),read('vehicle-material.glsl','text',true)]);
  if(!Array.isArray(catalog.models)||catalog.models.length<1||catalog.models.length>4)throw Error('Original indexed car model entries required');
  const models=await Promise.all(catalog.models.map(row=>read(row.file))),textures=new Map(),descriptions=new Map(),materials=[];
  for(const model of models)for(const part of model)for(const description of Object.values(part.textures??{})){if(typeof description?.file!=='string')throw Error('Original car texture description required');descriptions.set(description.file,description);}
  try{
   const loaded=await Promise.allSettled([...descriptions.keys()].map(async file=>{const texture=await textureLoader.loadAsync(url(file));texture.flipY=false;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;textures.set(file,texture);}));
   const failure=loaded.find(row=>row.status==='rejected');if(failure)throw failure.reason;
   for(const model of models){const parts=[];materials.push(parts);for(const part of model){const slots={};for(const [slot,description]of Object.entries(part.textures)){const texture=textures.get(description.file);if(slot==='5')texture.minFilter=texture.magFilter=THREE.NearestFilter;slots[slot]=texture;}parts.push(originalVehicleMaterial(slots,helpers));}}
   return new OriginalCarRenderer(catalog,inputs,models,materials,{capacity,onChange,ownedTextures:[...textures.values()],ownedMaterials:materials.flat()});
  }catch(error){for(const material of materials.flat())material.dispose();for(const texture of textures.values())texture.dispose();throw error;}
 }
 update(state,cameraPosition){
  if(this.disposed)throw Error('Original car renderer was disposed');
  if(state===null)return this.clear();
  const camera=cameraVector(cameraPosition);
  if(!vec(camera)||!state?.owner||!Number.isInteger(state.entryIndex)||state.entryIndex<0||!Array.isArray(state.visibleIds)||!Number.isInteger(state.commonCount)||state.commonCount<0||typeof state.getCommon!=='function'||typeof state.getVisual!=='function'||typeof state.getActor!=='function')throw Error('Original car scene owner, registered common list and providers required');
  if(this.owner!==state.owner){this.resetHeight();this.visualLatches.clear();this.owner=state.owner;}
  nativeVehicleLatchHeightScaleBase(this.height,state.core);
  const heightScale=nativeVehicleUpdateHeightScale(this.height,camera[2],capture.vehicleHeightScaleMultiplier)[2],appearance={...this.baseAppearance,position:this.baseAppearance.position.slice(),rotation:this.baseAppearance.rotation.slice()};
  //0068ae40 scales both model-origin offset and size from the true mesh curve.
  if(this.transform.heightScaleEnabled){appearance.position=appearance.position.map(n=>f(n*heightScale));appearance.scale=f(appearance.scale*heightScale);appearance.flags|=1;appearance.revision=(appearance.revision+1)&0xffff;}
  const records=[];
  nativeVehicleVisitSceneFrames({handlerIdentity:0x54abdf8c,appearanceIndex:state.entryIndex,visibleIds:state.visibleIds,commonCount:state.commonCount,runtime:this.runtime,appearanceFrame:appearance,
   getCommon:id=>{const common=state.getCommon(id);return common&&{activeIndex:common.sinkIndex,appearanceIndex:common.entryIndex,position:common.position,direction:common.direction};},
   submit:(id,frame)=>{
    const visual=state.getVisual(id);if(!word(visual?.field0))throw Error('Original scene visual row.field0 required');
    const actor=state.getActor(id);if(!word(actor?.flags)||!Number.isInteger(actor.controlByte)||actor.controlByte<0||actor.controlByte>255)throw Error('Existing original car actor flags/controlByte required');
    //7290a0's bit0x10 is the scene-submission latch (misc.z), not a motion
    // predicate. Keep its native transition in persistent visual ownership;
    // RAF must never change canonical/saved simulation bytes. Other source
    // control bits are refreshed from the actual actor on every submission.
    let latch=this.visualLatches.get(id);
    if(!latch||latch.actor!==actor||latch.field0!==visual.field0){latch={actor,field0:visual.field0,controlByte:actor.controlByte};this.visualLatches.set(id,latch);}
    latch.flags=actor.flags;latch.controlByte=(actor.controlByte&0xef)|(latch.controlByte&0x10);
    const vehiclePredicate=nativeCarRenderPredicate(latch),ownedFrame={...frame,position:frame.position.slice(),rotation:frame.rotation.slice()};
    records.push({id,frame:ownedFrame,matrix:nativeVehicleSceneMatrix(ownedFrame),paintByte:visual.field0&255,vehiclePredicate});
   },afterSubmit:(frame,basis)=>state.afterSubmit?.(frame,basis)});
  const configuration=state.configuration??{...this.inputs.lod.default,viewFactor:this.inputs.lod.viewInitialFactor};
  if(!finite(configuration.lodBase)||!finite(configuration.visibilityScale)||!finite(configuration.viewFactor))throw Error('Original car LOD configuration required');
  const changed=this.batches.update(records,camera,{visibilityScale:f(configuration.visibilityScale),lodScale:f(configuration.lodBase*configuration.viewFactor)});
  this.outputs=records;const active=new Set(records.map(row=>row.id));for(const id of this.visualLatches.keys())if(!active.has(id))this.visualLatches.delete(id);const modelCounts=this.batches.batches.map(batch=>batch.meshes[0].count);this.stats={submitted:records.length,rendered:modelCounts.reduce((sum,n)=>sum+n,0),modelCounts,heightScale};return changed;
 }
 clear(){
  if(this.disposed)return false;
  const changed=this.batches.update([],[0,0,0],{visibilityScale:this.inputs.lod.default.visibilityScale,lodScale:f(this.inputs.lod.default.lodBase*this.inputs.lod.viewInitialFactor)});this.owner=null;this.outputs=[];this.visualLatches.clear();this.resetHeight();this.stats={submitted:0,rendered:0,modelCounts:this.batches.batches.map(()=>0),heightScale:1};return changed;
 }
 dispose(){if(this.disposed)return;this.clear();this.batches.dispose();for(const material of this.ownedMaterials)material.dispose();for(const texture of this.ownedTextures)texture.dispose();this.disposed=true;}
}
