import {nativeVehicleRouteRandomFraction} from './vehicle-route-random.js';
const f=Math.fround,uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
export const NATIVE_UNLIMITED_TRANSPORT_LIFETIME=f(3.4028234663852886e38);

// Complete 00c27910. This resolves initial sink-TYPE indices in declared order;
// source attachment and destination-building selection occur later. Its RNG
// instance is at 01037954, separate from the road-choice instance at 00e7ad80.
export function nativeInitializeDestinationSelection(rule,{sinkIndex,randomState}={}){
 if(!Array.isArray(rule?.raw)||rule.raw.length!==36||!Array.isArray(rule.transports)||rule.raw[33]!==rule.transports.length||rule.transports.length<1||rule.transports.length>4096||typeof sinkIndex!=='function')throw Error('Original nonempty transport table and sink registry required');
 const rows=rule.transports.map(row=>{
  if(!uint(row?.sink)||!Array.isArray(row.life)||row.life.length!==2||!row.life.every(n=>Number.isFinite(n)&&Number.isFinite(f(n))))throw Error('Invalid original transport lifetime row');
  const life=row.life.map(f);if(life[0]>=0&&life[1]<life[0])throw Error('Unsupported reversed original transport lifetime');
  return{sink:row.sink,life};
 });
 let end=1;
 while(end<rows.length&&rows[end].life[0]<0)end++;
 let lifetime=NATIVE_UNLIMITED_TRANSPORT_LIFETIME;
 if(end<rows.length){
  const [low,high]=rows[end].life;
  lifetime=f(nativeVehicleRouteRandomFraction(randomState)*(high-low)+low);
 }
 const candidates=[];
 for(let i=0;i<end;i++){
  const index=sinkIndex(rows[i].sink);
  if(!Number.isInteger(index)||index< -0x80000000||index>0x7fffffff)throw Error('Missing original registered sink-type index');
  if(index>=0)candidates.push(index);
 }
 return{lifetime,start:0,end,candidates};
}
