import {nativeInitializeTransportActorAttributes,nativeInitializeCarSink} from './car-actor-initialization.js';
import {nativeCarPrepareSpawnPose} from './car-source-attachment.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;

// Complete 007242d0. Each reservation is the original three-word record:
// map key, encoded path and signed amount. The map's missing-key sentinel is
// represented by null; it still refunds the actor and notifies the path.
export function nativeReleaseCarRouteReservations(actor,common,providers){
 if(!Array.isArray(actor?.reservations)||actor.reservations.length>100000||!signed(actor.resourceBudget)||!signed(common?.sinkIndex)||!providers||['contextForSink','reservationCounter','notifyRouteChange'].some(key=>typeof providers[key]!=='function'))throw Error('Original car route reservations and consumers required');
 const records=actor.reservations,count=records.length;if(count===0)return;
 const context=providers.contextForSink(common.sinkIndex,true);
 for(let index=0;index<count;index++){
  const record=records[index];
  if(!word(record?.key)||!signed(record.encodedPath)||!signed(record.amount))throw Error('Original three-word route reservation required');
  const counter=providers.reservationCounter(record.key,record.encodedPath);
  if(counter!==null){
   if(!signed(counter?.amount))throw Error('Original route reservation counter required');
   counter.amount=Math.max(0,(counter.amount-record.amount)|0);
  }
  actor.resourceBudget=(actor.resourceBudget+record.amount)|0;
  providers.notifyRouteChange(context,record.encodedPath>>1);
 }
 records.length=0;
}

function appearanceOverride(properties){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original appearance override properties required');
 const property=properties.get(0x0ff671dc);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original appearance Key property type required');
 if(property.type!==32)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original appearance Key storage flags required');
 const key=property.flags&0x30?property.value?.[0]:property.value;
 if(!Array.isArray(key)||key.length!==3||!key.every(word))throw Error('Original appearance override Key required');
 return key;
}
const required=['transactionUnit','entryProperties','resolveEntry','setSceneEntry','getActor','contextForSink','reservationCounter','notifyRouteChange','transactionReference','resolveTransactionReference','getBaseActor','resetBaseActor','shapeForEntry','sinkForIndex','transactionForId','resourceIdentity','registerVisual','notifySink'];

// Complete 00729d50. This composes the real reservation release, attribute
// initialization and sink configuration rather than treating preparation as
// a target reset. Scene entry changes remain required actual consumers.
export function nativePrepareCarActor(common,id,providers){
 if(!signed(common?.entryIndex)||!signed(common.sinkIndex)||!signed(id)||id<0||!providers||required.some(key=>typeof providers[key]!=='function'))throw Error('Original car preparation state and consumers required');
 const unit=providers.transactionUnit(id,8);
 if(unit!==null&&!word(unit?.flags204))throw Error('Original transaction-linked unit flags required');
 if(unit!==null&&common.entryIndex>=0&&(unit.flags204&0x20000000)){
  const key=appearanceOverride(providers.entryProperties(common.entryIndex));
  if(key!==null){
   const entry=providers.resolveEntry(key[0]);if(!signed(entry))throw Error('Original appearance entry resolution required');
   providers.setSceneEntry(id,entry);common.entryIndex=entry;
  }
 }
 // This direct native call is 00728e30, not the pure lookup virtual +64.
 // Keep the existing explicit provider boundary for older compositions.
 if(providers.getOrCreateActor!==undefined&&typeof providers.getOrCreateActor!=='function')throw Error('Original car get-or-create owner required');
 const actor=providers.getOrCreateActor?providers.getOrCreateActor(id):providers.getActor(id);
 if(!actor||!word(actor.flags)||!signed(actor.backupEntry60))throw Error('Original prepared car actor required');
 nativeReleaseCarRouteReservations(actor,common,providers);
 if(actor.flags&0x20000000){
  actor.flags=(actor.flags&0xdfffffff)>>>0;
  providers.setSceneEntry(id,actor.backupEntry60);
  common.entryIndex=actor.backupEntry60;actor.backupEntry60=-1;
 }
 nativeInitializeTransportActorAttributes(common,id,providers);
 if(common.entryIndex>=0){
  const reference=providers.transactionReference(id),resolved=providers.resolveTransactionReference(reference);
  if(!signed(resolved))throw Error('Original preparation lifetime reference resolution required');
  if(resolved===id){
   const shape=providers.shapeForEntry(common.entryIndex);
   if(!shape||![shape.field30,shape.field34].every(n=>Number.isFinite(n)&&Number.isFinite(f(n))))throw Error('Original car shape +30/+34 values required');
   actor.field16c=f(shape.field30);actor.field170=f(shape.field34);
   nativeInitializeCarSink(actor,common,id,providers);
  }
 }
 return actor;
}

// Complete 00727530, called by actual handler startup. Actor initialization
// precedes optional visual-spawn consumption. Only a consumed spawn point
// increments the entry count/list here; ordinary unit admission happens later.
export function nativePrepareStartingCar(state,common,id,providers){
 if(!Array.isArray(state?.entries)||!signed(common?.entryIndex)||!signed(id)||id<0||!providers)throw Error('Original starting car state required');
 if(providers.prepareActor!==undefined&&typeof providers.prepareActor!=='function'||providers.prepareSpawnPose!==undefined&&typeof providers.prepareSpawnPose!=='function')throw Error('Original starting car consumers required');
 if(providers.prepareActor)providers.prepareActor(id,-1);else nativePrepareCarActor(common,id,providers);
 const spawned=providers.prepareSpawnPose?providers.prepareSpawnPose(id):nativeCarPrepareSpawnPose(common,id,providers);
 if(typeof spawned!=='boolean')throw Error('Original starting car spawn result required');
 if(!spawned)return false;
 const entry=state.entries[common.entryIndex];
 if(!word(entry?.count)||!Array.isArray(entry.ids)||entry.ids.length>=100000)throw Error('Original starting car entry count/list required');
 entry.count=(entry.count+1)>>>0;entry.ids.push(id);
 return true;
}
