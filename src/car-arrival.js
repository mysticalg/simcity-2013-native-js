import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {nativeCoreCanDeliver,nativeCoreDeliver} from './core-transaction-delivery.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original car arrival consumer required: '+key);return p[key](...args);};
function targetState(target){if(!signed(target?.unitIndex)||target.unitIndex<0||!signed(target.ruleIndex)||target.ruleIndex<0)throw Error('Original registered arrival unit/rule required');}
// Complete 00722130. Eligibility precedes reservation release, special-curve
// cleanup and actual delivery. The target record remains live across release;
// native code reads its unit/rule words again for the delivery call.
export function nativeAttemptCarArrival(actor,common,id,providers){
 if(!word(actor?.flags)||!Array.isArray(actor.reservations)||!actor.reservations.length||!word(actor.reservations[0]?.key)||!signed(id)||id<0)throw Error('Original reserved car arrival required');
 const target=call(providers,'reservationTarget',actor.reservations[0].key);targetState(target);
 const allowed=providers.canDeliver!==undefined?call(providers,'canDeliver',id,target.unitIndex,target.ruleIndex):nativeCoreCanDeliver(providers.coreState,id,target.unitIndex,target.ruleIndex,providers.coreDelivery);if(typeof allowed!=='boolean')throw Error('Original arrival eligibility result required');if(!allowed)return false;
 if(providers.releaseReservations!==undefined)call(providers,'releaseReservations',actor,common);else nativeReleaseCarRouteReservations(actor,common,providers);
 if(actor.flags&0x400)call(providers,'releaseCurve',actor);
 actor.flags=(actor.flags&0xfff3fbff)>>>0;targetState(target);if(providers.deliver!==undefined)call(providers,'deliver',id,target.unitIndex,target.ruleIndex);else nativeCoreDeliver(providers.coreState,id,target.unitIndex,target.ruleIndex,providers.coreDelivery);return true;
}
