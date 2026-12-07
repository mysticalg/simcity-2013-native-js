import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {nativeCarReservedDistance} from './car-reserved-distance.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original reservation validation consumer required: '+key);return p[key](...args);};
// Complete 007250f0. TRUE means search again, FALSE means a finite retained
// reservation distance was stored. A missing counter is deliberately retained;
// it differs from an existing invalid reservation, which the source releases.
export function nativeCarReservationNeedsRefresh(state,actor,common,record,path,direction,p){
 if(!signed(common?.sinkIndex)||!Array.isArray(actor?.reservations)||actor.reservations.length>100000||!word(actor.flags))throw Error('Original reservation validation state required');
 const context=call(p,'contextForSink',common.sinkIndex,true);
 if(actor.reservations.length===0)return true;
 const first=actor.reservations[0],key=first?.key;if(!word(key))throw Error('Original reserved target key required');
 const counter=call(p,'reservationCounter',key);if(counter===null)return true;
 if(!signed(counter?.amount)||!signed(first.encodedPath))throw Error('Original reservation counter/path required');
 const targetPath=first.encodedPath>>1,targetDirection=first.encodedPath&1;if(targetPath< -1)throw Error('Original reservation path identity required');
 if(targetPath!==-1){
  const records=context?.directional?.[targetDirection]?.[targetPath]?.records;if(!Array.isArray(records)||records.length>100000)throw Error('Original directional reservation registry required');
  for(const candidate of records){
   if(!word(candidate?.key))throw Error('Original registered reservation key required');if(candidate.key!==key)continue;
   const target=call(p,'reservationTarget',key);if(!signed(target?.capacity))throw Error('Original registered reservation capacity required');
   if(counter.amount<=target.capacity&&target.capacity>0){
    if(!finite(candidate.parameter))throw Error('Original registered target parameter required');
    const distance=p.reservedDistance!==undefined?call(p,'reservedDistance',actor,common,record,f(candidate.parameter),targetPath,targetDirection,path,direction):nativeCarReservedDistance(state,actor,common,record,f(candidate.parameter),targetPath,targetDirection,path,direction,p);
    if(!finite(distance))throw Error('Original retained reservation distance required');actor.field1a0=f(distance);if(distance!==MAX)return false;
   }
   break;
  }
 }
 if(p.releaseReservations!==undefined)call(p,'releaseReservations',actor,common);else nativeReleaseCarRouteReservations(actor,common,p);
 actor.flags=(actor.flags&0xffe3ffff)>>>0;return true;
}
