import {nativeVehicleRouteRandomFraction} from './vehicle-route-random.js';
import {NATIVE_UNLIMITED_TRANSPORT_LIFETIME} from './destination-initialization.js';
const f=Math.fround,uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));

// Whole00c27a70. The source rule belongs to the transaction's CURRENT rule
// index, not a remembered departure definition. Terminal0/1 queue the real
// core completion/failure;2 repeats the declared plan. Elapsed and active sink
// index belong to the caller and are deliberately not reset here.
export function nativeAdvanceTransportLifetime(id,common,{ruleForTransaction,sinkIndex,randomState,complete,fail}={}){
 if(!index(id)||!common||!finite(common.lifetime)||!index(common.start)||!index(common.end)||common.start>common.end||!Array.isArray(common.candidates)||![ruleForTransaction,sinkIndex,complete,fail].every(fn=>typeof fn==='function'))throw Error('Original transport common state and lifetime/core providers required');
 const rule=ruleForTransaction(id),rows=rule?.transports;
 if(!Array.isArray(rows)||!rows.length||rows.length>4096||common.end>=rows.length||rows.some(row=>!uint(row?.sink)||!Array.isArray(row.life)||row.life.length!==2||!row.life.every(finite)))throw Error('Current original transaction transport table required');
 const marker=rows[common.end].sink;
 if(marker===0){complete(id);return false;}
 if(marker===1){fail(id);return false;}
 if(marker===2){common.start=0;common.end=0;}else common.start=common.end;
 do{common.end++;}while(common.end<rows.length&&f(rows[common.end].life[0])<0);
 if(common.end<rows.length){
  const [low,high]=rows[common.end].life.map(f);
  // Native x87 keeps the product/sums extended until the final Float store.
  common.lifetime=f(nativeVehicleRouteRandomFraction(randomState)*(high-low)+low+f(common.lifetime));
 }else common.lifetime=NATIVE_UNLIMITED_TRANSPORT_LIFETIME;
 common.candidates.length=0;
 for(let i=common.start;i<common.end;i++){
  const value=sinkIndex(rows[i].sink);if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)throw Error('Original registered sink-type index required');
  if(value>=0)common.candidates.push(value);
 }
 return true;
}
