import {nativeLaneDistanceAt} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original reserved-distance consumer required: '+key);return p[key](...args);};
// Stationary guard and ordinary, full-path lane intervals of 00724390.
// The native cache is used through row11, then authored continuation replaces
// route selection. Required temporary curves remain an explicit owner gap.
export function nativeCarReservedDistance(state,actor,common,record,parameter,targetPath,targetDirection,path,direction,p={}){
 if(!word(actor?.flags)||!finite(actor.currentSpeed))throw Error('Original reserved-distance actor required');
 if(f(actor.currentSpeed)<=0){if(!finite(actor.field1a0))throw Error('Original retained reservation distance is unwritten');return f(actor.field1a0);}
 if(!signed(common?.sinkIndex)||!signed(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!finite(parameter)||!signed(targetPath)||targetPath<0||![0,1].includes(targetDirection)||!signed(path)||path<0||![0,1].includes(direction)||!finite(actor.field16c)||!byte(actor.controlByte))throw Error('Original moving reservation traversal required');
 call(p,'contextForSink',common.sinkIndex,true);
 if(actor.flags&0x400)throw Error('Original reserved-distance special-curve owner required');
 const lane=actor.laneBytes?.[2];if(!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original reserved-distance lane required');
 let start=f(record.previousParameter),end=direction^1,accumulated=f(-f(actor.field16c)),index=1;
 while(true){
  if(index>100000)throw Error('Original reserved-distance traversal exceeds browser bound');
  const samples=state?.primary?.[path]?.samples,boundary=state?.laneIntervals?.[path]?.[direction===0?'maximum':'minimum']?.[lane];
  if(!finite(boundary))throw Error('Original reserved-distance lane boundary required');
  if(f(boundary)!==(direction^1))throw Error('Original reserved-distance temporary junction-curve owner required');
  let found=false;
  if(targetPath===path&&(direction===0?start<=f(parameter)&&f(parameter)<=end:end<=f(parameter)&&f(parameter)<=start)){
   const flags=state?.pathStates?.[path]?.flags;if(!byte(flags))throw Error('Original reserved-distance road flags required');
   found=actor.controlByte&4?targetDirection===direction||!!(flags&8):!!(flags&2)||targetDirection===direction;
   if(found&&f(parameter)!==-1)accumulated=f((nativeLaneDistanceAt(samples,parameter,direction)-nativeLaneDistanceAt(samples,start,direction))+accumulated);
  }
  let next,side;
  if(index<12){const encoded=nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);next=encoded>>1;side=encoded&1;}
  else{next=nativeGraphNextAuthoredPath(state.roadGraph,path,direction^1);side=direction;}
  if(found)return accumulated;
  if(next===-1)return MAX;
  accumulated=f(f(nativeLaneDistanceAt(samples,end,direction)-nativeLaneDistanceAt(samples,start,direction))+accumulated);
  start=side;end=side^1;path=next;direction=side;index++;
 }
}
