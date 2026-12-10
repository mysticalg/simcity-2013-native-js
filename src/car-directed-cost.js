import {nativeCarReserveOnRoad} from './car-route-reservations.js';
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));
function actorFor(providers,id){
 if(!Number.isInteger(id)||id<0||id>0x7fffffff||typeof providers?.getActor!=='function')throw Error('Original directed-cost actor lookup required');
 const actor=providers.getActor(id);if(actor===null||typeof actor!=='object')throw Error('Original directed-cost actor is not registered');return actor;
}
// 007278d0 calls Vehicle virtual+64 (00723560), the existing actor hash
// lookup, once. The returned actor is the second argument of BOTH direct
// 00726cc0 queries. It is not a transaction key or newly allocated car.
// reserve=false keeps resource budget/reservation vectors unchanged, while
// real candidate checks can still change the actor's source control byte.
export function nativeCarDirectedCosts(state,context,id,path,parameter,providers){
 if(!finite(parameter))throw Error('Original directed-cost lane parameter required');
 const actor=actorFor(providers,id);
 return[nativeCarReserveOnRoad(state,context,actor,path,0,parameter,1,false,providers),nativeCarReserveOnRoad(state,context,actor,path,1,parameter,0,false,providers)];
}
// Explicit one-query adapter for callers which already own lookup scheduling.
export function nativeCarDirectedCost(state,context,id,path,direction,start,end,reserve,providers){
 if(![false,true,0,1].includes(reserve))throw Error('Original directed-cost reservation flag required');
 return nativeCarReserveOnRoad(state,context,actorFor(providers,id),path,direction,start,end,!!reserve,providers);
}
