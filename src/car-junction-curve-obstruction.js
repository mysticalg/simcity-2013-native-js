import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
//Complete0072BA90. Secondary queues own real temporary junction cursors;
//their next encoded path and both current/future lanes select an obstruction.
export function nativeCarFindJunctionCurveBlocker(state,id,lane,nextLane,path,direction,nextEncoded,start,end,p){
 if(![id,lane,nextLane,path,nextEncoded].every(signed)||id<0||path<0||![0,1].includes(direction)||![start,end].every(finite))throw Error('Original junction-curve blockage query required');
 const queue=state?.secondary?.[path]?.queues?.[direction];
 if(!Array.isArray(queue)||queue.length>100000||queue.some(row=>!Array.isArray(row)||row.length!==5||row.some(n=>!Number.isInteger(n)||n<0||n>0xffffffff)))throw Error('Actual original junction queue owner required');
 start=f(start);end=f(end);
 for(let i=queue.length-1;i>=0;i--){
  const other=queue[i][4]|0;if(other<0||other===id)continue;
  const get=p?.getOrCreateActor??p?.getActor;if(typeof get!=='function')throw Error('Actual junction actor lookup required');
  const actor=get(other);if(!actor||!Array.isArray(actor.rows)||!Array.isArray(actor.rows[1]))throw Error('Actual junction actor route required');
  if(actor.rows[1][0]!==nextEncoded)continue;
  const future=nativeCarLaneAtCachedPath(state,actor,other,0,p),bytes=actor.laneBytes;
  if(!Array.isArray(bytes)||bytes.length!==3||bytes.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('Original junction actor lane bytes required');
  if((bytes[2]<<24>>24)!==lane&&(bytes[0]<<24>>24)!==lane&&future!==nextLane)continue;
  if(!finite(actor.field178)||!finite(actor.field170))throw Error('Original junction actor curve cursor and rear extent required');
  let front=f(actor.field178),rear=front;
  const distance=f(nativeLaneDistanceAt(actor.curveSamples,front,0)+f(actor.field170));
  if(distance<=0)front=0;else rear=nativeLaneParameterAt(actor.curveSamples,distance,0).parameter;
  if((start<front&&front<=end)||(start<rear&&rear<=end))return{agentId:other,parameter:front,extent:distance<0?f(f(actor.field170)-distance):f(actor.field170)};
 }
 return null;
}
