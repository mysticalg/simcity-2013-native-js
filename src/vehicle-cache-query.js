import {nativeVehicleSelectQueriedRoute} from './vehicle-route-query.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original cached-path consumer required: '+key);return p[key](...args);};
function pathAt(actor,index){const row=actor?.rows?.[index];if(!Array.isArray(actor?.rows)||actor.rows.length!==12||!Array.isArray(row)||!Number.isInteger(row[0])||row[0]<-32768||row[0]>32767)throw Error('Original signed cached path word required');return row[0];}
// Complete 0071e1e0. Selection beyond the twelve rows uses a temporary output
// control bit: it does NOT write that bit into the actor. Every iteration
// reloads the actual actor control byte, retaining real query/RNG ownership.
export function nativeVehicleCachedPathAt(state,actor,id,index,providers){
 if(!signed(id)||id<0||!Number.isInteger(index)||index<0||index>100000)throw Error('Original cached-path request required');
 if(index<12)return pathAt(actor,index);
 const common=call(providers,'getCommon',id);if(!signed(common?.sinkIndex))throw Error('Original cached-path sink required');
 const context=call(providers,'contextForSink',common.sinkIndex,true);let encoded=pathAt(actor,11);
 for(let step=12;step<=index;step++){
  if(!byte(actor.controlByte))throw Error('Original cached-path control byte required');
  const request={path:encoded>>1,direction:encoded&1,controlBit:actor.controlByte&1,flag3:actor.controlByte>>3&1,continuationByte:0,flag2:actor.controlByte>>2&1};
  if(providers.selectRoute!==undefined){const result=call(providers,'selectRoute',context,request);if(!signed(result?.encoded))throw Error('Original cached-path selection required');encoded=result.encoded;}
  else{if(context?.routeState?.graph!==state?.roadGraph)throw Error('Original cached-path query must share the road graph');encoded=nativeVehicleSelectQueriedRoute(context,request).encoded;}
 }
 return encoded;
}
