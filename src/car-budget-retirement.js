import {nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
import {nativeAttemptCarArrival} from './car-arrival.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original car budget consumer required: '+key);return p[key](...args);};

// Complete7275a0 cache result. The source retains only the FIRST qualifying
// path of each direction, at most two words.736080 clears the map AFTER
// all unit waiting passes; this function must not silently rebuild it early.
export function nativeCarBudgetPaths(state,sink,context){
 if(!(state?.budgetPathCache instanceof Map)||!signed(sink)||sink<0||!Array.isArray(state.roadGraph?.pathSlots))throw Error('Original car budget path-cache owner required');
 if(state.budgetPathCache.has(sink))return state.budgetPathCache.get(sink);
 const result=[];
 for(const direction of[0,1]){
  const rows=context?.directional?.[direction],costs=context?.routeState?.costRecords?.[direction];if(!Array.isArray(rows)||!Array.isArray(costs)||rows.length!==costs.length)throw Error('Original directional count/cost tables required');
  for(let path=0;path<rows.length;path++){
   const slot=state.roadGraph.pathSlots[path];if(slot===undefined)continue;if(!word(slot)||!signed(rows[path]?.count)||!Number.isFinite(costs[path]?.value)||!Number.isFinite(f(costs[path].value)))throw Error('Original budget path/cost fields required');
   if(!(slot&1)&&rows[path].count>0&&f(costs[path].value)!==MAX){result.push(path*2|direction);break;}
  }
 }
 state.budgetPathCache.set(sink,result);return result;
}

// Complete729160. This is the original capacity-budget delivery attempt,
// NOT a discard/age predicate. It reserves a real live target before invoking
// the same genuine eligibility, reservation release and delivery owner used
// by a car that travelled to the target. Source does not debit resourceBudget
// during this special reservation append; preserve that exact behavior.
export function nativeCarRetireOverBudget(state,id,p){
 if(!signed(id)||id<0)throw Error('Original car budget transaction ID required');const common=call(p,'getCommon',id),actor=call(p,'getOrCreateActor',id);
 if(!Number.isInteger(actor?.flag5c)||actor.flag5c<0||actor.flag5c>255||!Array.isArray(actor.reservations))throw Error('Original car budget actor required');
 if(actor.flag5c===0)return false;
 const arrive=()=>p.attemptArrival!==undefined?call(p,'attemptArrival',actor,common,id):nativeAttemptCarArrival(actor,common,id,p);
 if(actor.reservations.length){const value=arrive();if(typeof value!=='boolean')throw Error('Original budget arrival result required');return value;}
 const context=call(p,'contextForSink',common?.sinkIndex,true),paths=p.budgetPaths!==undefined?call(p,'budgetPaths',common.sinkIndex,context):nativeCarBudgetPaths(state,common.sinkIndex,context);
 if(!Array.isArray(paths)||paths.length>100000||!paths.every(n=>signed(n)&&n>=0))throw Error('Original cached budget paths required');if(!paths.length)return false;
 const encoded=paths[nativeVehicleRouteRandomInteger(state.roadRandom,paths.length)],path=encoded>>1,direction=encoded&1,records=context?.directional?.[direction]?.[path]?.records;
 if(!Array.isArray(records)||records.length>100000)throw Error('Original budget target registry required');
 for(const candidate of records){
  if(!word(candidate?.key))throw Error('Original budget destination key required');const target=call(p,'reservationTarget',candidate.key);if(!signed(target?.capacity)||!signed(target.unitIndex))throw Error('Original budget target capacity/unit required');if(target.capacity<=0||target.unitIndex===-1)continue;
  // The counter provider resolves the first record of the native key-owned
  // vector. A missing/empty vector is null; it cannot be invented as amount0.
  const counter=call(p,'reservationCounter',candidate.key);if(counter===null)continue;if(!signed(counter?.amount))throw Error('Original budget reservation counter required');if(counter.amount>=target.capacity)continue;
  counter.amount=(counter.amount+1)|0;actor.reservations.push({key:candidate.key,encodedPath:encoded,amount:1});const value=arrive();if(typeof value!=='boolean')throw Error('Original budget arrival result required');return value;
 }
 return false;
}
