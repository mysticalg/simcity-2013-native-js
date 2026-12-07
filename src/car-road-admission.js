import {nativePrepareCarActor} from './car-actor-preparation.js';
import {nativeCarSourceSupportsSink,nativeCarAlternateAdmissionAllowed,nativeCarPrepareSpawnPose,nativeCarAttachToSource} from './car-source-attachment.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const bool=(value)=>{if(typeof value!=='boolean')throw Error('Original car admission predicate required');return value;};

// Complete 0083c570. Candidate order is significant. No positive context
// leaves the current sink unchanged, but still invokes road admission.
export function nativeFallbackCarRoadAdmission(common,id,spawn,providers){
 if(!signed(id)||id<0||typeof spawn!=='boolean'||!signed(common?.sinkIndex)||!Array.isArray(common.candidates)||common.candidates.length>100000||!common.candidates.every(n=>signed(n)&&n>=0)||!providers||['contextForSink','updateSinkVisual','admitToRoad'].some(key=>typeof providers[key]!=='function'))throw Error('Original car common record and fallback admission providers required');
 for(const candidate of common.candidates){
  const context=providers.contextForSink(candidate,true);
  if(!signed(context?.capacity30))throw Error('Original sink context capacity required');
  if(context.capacity30<=0)continue;
  common.sinkIndex=candidate;
  providers.updateSinkVisual(common,id);
  break;
 }
 return bool(providers.admitToRoad(id,spawn));
}

// Complete 0072a570 control/state flow. Original source support, alternate
// admission, spawn control and attachment control are used by default. Scene
// geometry/pose consumers remain required; missing work is not success.
export function nativeAdmitQueuedCar(state,common,id,sourceUnit,providers){
 const required=['retireOverBudget','resolveSourceAttachment','fallbackAdmission','getActor','queueRecords','commitEntryPose','requestRemoval'];
 if(!word(state?.activeCount)||!word(state.limit2ac)||!word(state.limit2b0)||!Array.isArray(state.entries)||!signed(common?.entryIndex)||!signed(common.sinkIndex)||!signed(common.queueIdentity)||!signed(id)||id<0||!signed(sourceUnit)||sourceUnit< -1||!providers||required.some(key=>typeof providers[key]!=='function'))throw Error('Original queued car admission state and providers required');
 const actorFor=()=>{const actor=providers.getActor(id);if(!word(actor?.flags))throw Error('Original admitted car actor required');return actor;};
 const remove=()=>{providers.requestRemoval(id);return {admitted:false,reason:'removal'};};
 if(providers.prepareActor!==undefined&&typeof providers.prepareActor!=='function')throw Error('Original actor preparation consumer required');
 for(const key of ['sourceSupportsSink','alternateAdmissionAllowed','prepareSpawnPose','attachToSource'])if(providers[key]!==undefined&&typeof providers[key]!=='function')throw Error('Original source attachment providers required');
 if(providers.prepareActor)providers.prepareActor(id,-1);else nativePrepareCarActor(common,id,providers);
 if((state.activeCount>state.limit2ac||state.activeCount>state.limit2b0)&&bool(providers.retireOverBudget(id)))return {admitted:false,reason:'budget-retired'};
 providers.resolveSourceAttachment(common,id);
 let admitted;
 if(sourceUnit===-1)admitted=bool(providers.fallbackAdmission(id,false));
 else{
  let alternate=false;
  const supports=providers.sourceSupportsSink?providers.sourceSupportsSink(sourceUnit,common.sinkIndex,false):nativeCarSourceSupportsSink(sourceUnit,common.sinkIndex,false,providers);
  if(!bool(supports))alternate=bool(providers.alternateAdmissionAllowed?providers.alternateAdmissionAllowed(id,common.sinkIndex):nativeCarAlternateAdmissionAllowed(id,common.sinkIndex,providers));
  const spawn=bool(providers.prepareSpawnPose?providers.prepareSpawnPose(id):nativeCarPrepareSpawnPose(common,id,providers));
  if(alternate){
   admitted=bool(providers.fallbackAdmission(id,spawn));
   if(!admitted)return remove();
   if(spawn){
    const actor=actorFor();actor.flags=(actor.flags|2)>>>0;
    if(common.queueIdentity<0)throw Error('Original admitted road queue identity required');
    const path=common.queueIdentity>>1,direction=common.queueIdentity&1;
    const records=providers.queueRecords(path,direction);
    if(!Array.isArray(records)||records.length>100000||records.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)))throw Error('Original admitted road records required');
    const record=records.find(row=>row[4]===id);
    if(record){
     const view=new DataView(new ArrayBuffer(4));view.setUint32(0,record[0],true);
     providers.commitEntryPose(actor,common,id,view.getFloat32(0,true),path,direction);
    }
   }
  }else{
   admitted=bool(providers.attachToSource?providers.attachToSource(id,sourceUnit,-1,true,true,!spawn):nativeCarAttachToSource(common,id,sourceUnit,-1,1,true,!spawn,providers));
   if(admitted){if(spawn){const actor=actorFor();actor.flags=(actor.flags|2)>>>0;}}
   else admitted=bool(providers.fallbackAdmission(id,false));
  }
 }
 if(!admitted||common.entryIndex<0)return remove();
 const actor=actorFor();
 if(!(actor.flags&0x04000000)){
  const entry=state.entries[common.entryIndex];
  if(!word(entry?.count)||!Array.isArray(entry.ids)||entry.ids.length>=100000)throw Error('Original per-transport active count/list required');
  state.activeCount=(state.activeCount+1)>>>0;entry.count=(entry.count+1)>>>0;entry.ids.push(id);
 }
 return {admitted:true,reason:'admitted'};
}
