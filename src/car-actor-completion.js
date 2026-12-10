import {nativeResetCarRouteState} from './car-actor-state.js';
import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original car completion owner required: '+key);return p[key](...args);};

// 006b7460, including 006b6480's ordered first-match removal. Global-manager
// ownership and reset-origin globals are explicit, not an invented singleton.
export function nativeReleaseCarExternalRoute(manager,identity,id,providers){
 if(!signed(id)||id<0||!Number.isInteger(identity)||identity<0||identity>0xffffffff||!manager||!(manager.vehicleActors===null||manager.vehicleActors instanceof Map))throw Error('Original external route manager required');
 if(identity!==0x54abdf8c||manager.vehicleActors===null)return;
 const actor=manager.vehicleActors.get(id);if(!actor)return;
 const route=actor.routeState;if(!Array.isArray(route?.words)||route.words.length!==14)throw Error('Original completed car route state required');
 if(route.words[0]!==0xffffffff){
  if(!Array.isArray(manager.pendingIds)||!manager.pendingIds.every(signed))throw Error('Original pending external-route list required');
  const at=manager.pendingIds.indexOf(id);if(at>=0)manager.pendingIds.splice(at,1);
  if(route.words[2]!==0)call(providers,'dispatchRouteRelease',route.words[0],route.words[2],1000,id);
  call(providers,'releaseRouteOwner',route,1);
 }
 nativeResetCarRouteState(route,manager.routeOrigin,providers);
}

// Shared public-queue marker operation. Consumption leaves native negative
// markers for the ordinary queue compactor and does not reorder survivors.
export function nativeRemoveCarQueueRecord(records,id){
 if(!Array.isArray(records)||records.length>100000||!signed(id)||id<0)throw Error('Original owned car queue required');
 for(const row of records){if(!Array.isArray(row)||row.length!==5)throw Error('Original five-word car queue record required');if(row[4]===id){row[4]=0xffffffff;return true;}}
 return false;
}

// Complete 0083c4d0. Private removal additionally releases reservations and
// clears the actor's source reference using the actual runtime reset pair.
export function nativeRemovePrivateCarQueueRecord(records,id,providers){
 if(!Array.isArray(records)||records.length>100000||!signed(id)||id<0)throw Error('Original owned private queue required');
 for(const row of records){
  if(!Array.isArray(row)||row.length!==5)throw Error('Original five-word private queue record required');
  if(row[4]!==id)continue;
  const actor=call(providers,'getActor',id),common=call(providers,'getCommon',id),reference=providers?.actorDefaults?.sourceReference;
  if(!Array.isArray(reference)||reference.length!==2||!reference.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))throw Error('Original source-reference reset globals required');
  nativeReleaseCarRouteReservations(actor,common,providers);
  row[4]=0xffffffff;actor.sourceReference=[...reference];return true;
 }
 return false;
}

// Complete 0083e680 over the real per-unit source-state map and reference
// resolver. A negative queue identity returns before looking up an actor.
export function nativeRemovePrivateCarQueue(state,id,queueIdentity,providers){
 const common=call(providers,'getCommon',id);if(!signed(common?.sinkIndex)||!signed(queueIdentity))throw Error('Original private removal common state required');
 if(common.sinkIndex<0||queueIdentity<0)return false;
 const actor=call(providers,'getActor',id);if(actor===null)return false;if(!actor)throw Error('Original private removal actor result required');
 const unit=call(providers,'unitReferenceIndex',actor.sourceReference);if(!signed(unit))throw Error('Original resolved source-unit index required');if(unit===-1)return false;
 if(!(state?.sourceStates instanceof Map))throw Error('Original source queue map required');
 const source=state.sourceStates.get(unit);if(!source)return false;
 const path=queueIdentity>>1;if(!Array.isArray(source.pathRows)||path>=source.pathRows.length)return false;
 return nativeRemovePrivateCarQueueRecord(source.pathRows[path].queues[queueIdentity&1],id,providers);
}

// Complete 00723fb0 -> 0083c600 queue control. The secondary queue is searched
// first, then the public queue. Temporary-curve release is a required owner.
export function nativeRemovePublicCarQueue(state,id,queueIdentity,providers){
 if(!signed(id)||id<0||!signed(queueIdentity))throw Error('Original public removal identity required');
 const actor=call(providers,'getActor',id);if(actor!==null&&(!actor||!Number.isInteger(actor.flags)))throw Error('Original public removal actor result required');
 if(actor&&(actor.flags&0x400))call(providers,'releaseTemporaryCurve',actor);
 const common=call(providers,'getCommon',id);if(!signed(common?.sinkIndex))throw Error('Original public removal common record required');
 if(common.sinkIndex<0||queueIdentity<0)return false;
 if(!Array.isArray(state?.secondary)||!Array.isArray(state.primary))throw Error('Original public/secondary queues required');
 const path=queueIdentity>>1,direction=queueIdentity&1;
 if(path<state.secondary.length&&nativeRemoveCarQueueRecord(state.secondary[path].queues[direction],id))return true;
 return path<state.primary.length&&nativeRemoveCarQueueRecord(state.primary[path].queues[direction],id);
}

// Complete 007269c0 logical destruction. JavaScript owns the actor hash-map
// allocation; the original route-reservation effects run before removing it.
// The real scene owner must also unregister the corresponding visual.
export function nativeDestroyCarActor(state,id,providers){
 if(!(state?.actors instanceof Map)||!signed(id)||id<0)throw Error('Original car actor storage required');
 const actor=state.actors.get(id),common=call(providers,'getCommon',id);if(!actor)throw Error('Original live car destruction identity required');
 nativeReleaseCarRouteReservations(actor,common,providers);
 state.actors.delete(id);
 call(providers,'unregisterScene',id);
}
