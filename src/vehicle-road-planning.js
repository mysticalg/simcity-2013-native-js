import {nativeVehicleSpeedRequest,nativeVehicleSpeedLimits} from './vehicle-speed-request.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativeLaneDistanceAt} from './lane-distance.js';
import {nativeCarCrossRoadBlocker} from './car-road-clearance.js';
import {nativeVehicleSpeedLookahead} from './vehicle-speed-lookahead.js';
import {nativeCarDestinationDistance} from './car-destination-distance.js';
import {nativeCarRoadObstruction} from './car-road-obstruction.js';
import {nativeCarReservationNeedsRefresh} from './car-reservation-validation.js';
import {nativeBeginCarLaneChange} from './car-lane-change.js';
import {nativeCarTargetHasPath,nativeCarTargetArrivalMode,nativeCarSinkArrivalMode} from './car-destination-mode.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original road planning consumer required: '+key);return p[key](...args);};
function truth(p,key,...args){const result=call(p,key,...args);if(typeof result!=='boolean')throw Error('Original road planning Boolean required: '+key);return result;}
function distance(p,key,...args){const result=call(p,key,...args);if(!finite(result))throw Error('Original road planning distance required: '+key);return f(result);}
function roadDistance(state,p,key,...args){return key==='roadObstruction'&&p?.roadObstruction===undefined?nativeCarRoadObstruction(state,...args,p):distance(p,key,...args);}
function flags(actor,value){actor.flags=value>>>0;}
function lane(actor,index=2){const value=actor.laneBytes?.[index];if(!byte(value)||(value<<24>>24)<0||(value<<24>>24)>3)throw Error('Original four-lane planning index required');return value<<24>>24;}
function commonFor(p,id){const value=call(p,'getCommon',id);if(!signed(value?.sinkIndex)||!finite(value.maxSpeed))throw Error('Original road planning common state required');return value;}
function change(state,p,record,actor,next,path,direction,scratch){return p?.tryChangeLane!==undefined?truth(p,'tryChangeLane',record,actor,next,path,direction,scratch):nativeTryCarRoadLaneChange(state,record,actor,next,path,direction,scratch,p);}
function beginChange(state,p,actor,id,path,right){const key=right?'beginRightLaneChange':'beginLeftLaneChange';return p?.[key]!==undefined?call(p,key,actor,id,path):nativeBeginCarLaneChange(state,actor,id,path,right,p);}

// Complete 00731dc0. Entry/turn lifecycle flags reject BEFORE querying the
// neighboring lane. A clear forward lane still requires actual rear clearance.
// The obstruction output here is LOCAL, not actor+1c0 used by the main plan.
export function nativeTryCarRoadLaneChange(state,record,actor,next,path,direction,scratch,p){
 if(!word(actor?.flags))throw Error('Original lane-change actor flags required');
 if(actor.flags&0x014277ea)return false;
 if(!Number.isInteger(next)||next<0||next>3||!signed(path)||path<0||![0,1].includes(direction)||!finite(record?.previousParameter)||!signed(record.agentId)||!Array.isArray(scratch)||scratch.length!==4)throw Error('Original lane-change query required');
 const ahead=scratch[next],output={value:-1};if(!signed(ahead?.id)||!finite(ahead.parameter))throw Error('Original neighboring lane scratch record required');
 const stop=ahead.id===-1?roadDistance(state,p,'roadObstruction',record,actor,next,path,direction,output):distance(p,'followingObstruction',record,actor,ahead.actor,ahead.id,ahead.parameter,path,direction,output);
 if(stop!==MAX)return false;
 const at=nativeLaneDistanceAt(state?.primary?.[path]?.samples,f(record.previousParameter),direction),budget={value:200};
 const blocker=p?.crossRoadBlocker!==undefined?call(p,'crossRoadBlocker',record.agentId,path,direction,next,at,budget,true):nativeCarCrossRoadBlocker(state,record.agentId,path,direction,next,at,budget,true,p);
 if(!signed(blocker))throw Error('Original rear lane-change clearance result required');return blocker===-1;
}

// 0073542d..007354f0 and 00735a1b..00735a85. Source-order ties and flag22
// enter this same fallback; they do not select an arbitrary minimum distance.
function fallback(state,actor,common,record,path,direction,laneCount,scratch,p){
 if(actor.flags&0x1e0){flags(actor,(actor.flags&0xfffffff3)|1);return;}
 if(!(actor.flags&2)){
  const next=lane(actor)+1;
  if(next<laneCount&&change(state,p,record,actor,next,path,direction,scratch)){
   beginChange(state,p,actor,record.agentId,path,true);flags(actor,actor.flags&0xfffffffe);
  }else{flags(actor,actor.flags&0xffe3ffea);actor.speedChange=0;}
  return;
 }
 flags(actor,actor.flags|1);
 const unitIndex=call(p,'transactionTargetUnit',record.agentId);if(!signed(unitIndex))throw Error('Original planned transaction target reference required');
 if(unitIndex>=0){
  const points=call(p,'unitSpawnPoints',unitIndex);
  if(points!==null){const sink=call(p,'sinkForIndex',common.sinkIndex);if(truth(p,'queryPlanSpawn',points,sink))return;}
 }
 flags(actor,actor.flags&0xfffffffd);
}

function obstructed(state,actor,common,record,path,direction,laneCount,scratch,laneIndex,stop,p){
 const aheadSpawn=scratch[laneIndex].actor===null?false:!!(scratch[laneIndex].actor.flags&2),other=commonFor(p,actor.field1c0);
 if(((actor.controlByte&2)||aheadSpawn||f(common.maxSpeed)>f(other.maxSpeed))&&lane(actor)!==0&&!(actor.controlByte&64)){
  const changed=change(state,p,record,actor,lane(actor)-1,path,direction,scratch);actor.controlByte|=64;
  if(changed){beginChange(state,p,actor,record.agentId,path,false);flags(actor,actor.flags&0xffe3ffef);actor.stopDistance174=stop;return;}
 }
 const next=lane(actor)+1;
 if(!(!(actor.controlByte&2)&&!aheadSpawn&&f(other.maxSpeed)<=f(common.maxSpeed))&&next<laneCount&&change(state,p,record,actor,next,path,direction,scratch)){
  beginChange(state,p,actor,record.agentId,path,true);flags(actor,actor.flags&0xffe3ffef);actor.stopDistance174=stop;
 }else{flags(actor,(actor.flags|5)&0xffe3ffef);actor.stopDistance174=stop;}
}

function destination(actor,stop,p){
 const key=actor.reservations[0]?.key;if(!word(key))throw Error('Original destination stop requires an acquired reservation');
 const target=call(p,'reservationTarget',key);if(!signed(target?.unitIndex)||!signed(target.sinkIndex))throw Error('Original destination target record required');
 if(p.targetHasPath!==undefined?truth(p,'targetHasPath',target.unitIndex,target.sinkIndex,true):nativeCarTargetHasPath(target.unitIndex,target.sinkIndex,true,p))flags(actor,actor.flags|0x100001);
 else if(p.targetMode4d0!==undefined?truth(p,'targetMode4d0',target):nativeCarTargetArrivalMode(target,true,p))flags(actor,(actor.flags&0xfffffffe)|0x80000);
 else if(p.targetMode470!==undefined?truth(p,'targetMode470',target):nativeCarTargetArrivalMode(target,false,p))flags(actor,actor.flags|0x40001);
 else{
  const sink=call(p,'sinkForIndex',target.sinkIndex);
  if(p.sinkMode5c0!==undefined?truth(p,'sinkMode5c0',sink):nativeCarSinkArrivalMode(sink,true))flags(actor,(actor.flags&0xfffffffe)|0x80000);
  else if(p.sinkMode580!==undefined?truth(p,'sinkMode580',sink):nativeCarSinkArrivalMode(sink,false))flags(actor,actor.flags|0x40001);
  else flags(actor,actor.flags|0x100001);
 }
 flags(actor,actor.flags&0xffffffeb);actor.stopDistance174=stop;
 if((actor.flags&0x100000)&&(stop>f(actor.field164)||f(actor.currentSpeed)<100))flags(actor,actor.flags&0xfffffffe);
 if((actor.flags&0x40000)&&stop>f(actor.field164)&&f(actor.currentSpeed)===0)flags(actor,actor.flags&0xfffffffe);
}

// Complete 00735300 decision/queue control. Obstruction, destination queries,
// lane changes, spawn/target modes and lookahead remain explicit native owners.
// It does not assign trips, synthesize clear-road answers or choose a route.
export function nativePlanCarRoadQueue(state,records,path,direction,laneCount,p){
 if(!Array.isArray(records)||records.length>100000||!signed(path)||path<0||![0,1].includes(direction)||!Number.isInteger(laneCount)||laneCount<0||laneCount>4||!finite(state?.delta)||state.delta<0)throw Error('Original public-road planning queue required');
 const bounds=state.laneIntervals?.[path]?.[direction===0?'maximum':'minimum'];if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(finite))throw Error('Original directional planning lane bounds required');
 const scratch=bounds.map(limit=>({actor:null,id:-1,parameter:0,limit:f(limit)})),count=records.length;
 for(let index=0;index<count;index++){
  const record=records[index];if(!signed(record?.agentId))throw Error('Original planned road record ID required');if(record.agentId<0)continue;
  const common=commonFor(p,record.agentId);if(common.sinkIndex===-1)continue;
  const actor=call(p,'getActor',record.agentId);if(!word(actor?.flags)||!byte(actor.controlByte)||!Array.isArray(actor.reservations)||!['currentSpeed','attribute38','field164','stopDistance174','stoppedTime','field188','field18c','field190'].every(key=>finite(actor[key]))||!finite(record.previousParameter))throw Error('Original public-road planning actor/storage required');
  const currentLane=lane(actor);actor.field1c0=-1;
  if(actor.flags&2){scratch[currentLane].parameter=f(record.previousParameter);fallback(state,actor,common,record,path,direction,laneCount,scratch,p);}
  else if(actor.flags&0x400000)fallback(state,actor,common,record,path,direction,laneCount,scratch,p);
  else{
   if((actor.controlByte&2)&&f(actor.stoppedTime)<10)call(p,'clearStalledCar',actor);
   const ahead=scratch[currentLane],output={get value(){return actor.field1c0;},set value(value){if(!signed(value))throw Error('Original obstruction actor identity required');actor.field1c0=value;}};
   const obstruction=!(actor.flags&0x400)&&ahead.id!==-1?distance(p,'followingObstruction',record,actor,ahead.actor,ahead.id,ahead.parameter,path,direction,output):roadDistance(state,p,'roadObstruction',record,actor,currentLane,path,direction,output);
   const pending=f(actor.field188),special=(actor.flags&0x300)&&truth(p,'specialStop',record,actor,path,direction,false)?0:MAX;
   let stop;
   const needsRefresh=!actor.reservations.length||(p?.reservationActive!==undefined?truth(p,'reservationActive',actor,common,record,path,direction):nativeCarReservationNeedsRefresh(state,actor,common,record,path,direction,p));
   if(needsRefresh){stop=p?.destinationDistance!==undefined?distance(p,'destinationDistance',record,actor,common,path,direction):nativeCarDestinationDistance(actor,{state,common,record,path,direction,providers:p});actor.field1a0=stop;}
   else {if(f(actor.currentSpeed)!==0&&!finite(actor.field1a0))throw Error('Original retained reservation distance is unwritten');stop=f(actor.currentSpeed)===0?MAX:f(actor.field1a0);}
   if(actor.reservations.length&&stop>f(actor.field164))stop=MAX;
   if(obstruction!==MAX&&obstruction<special&&obstruction<pending&&obstruction<stop)obstructed(state,actor,common,record,path,direction,laneCount,scratch,currentLane,obstruction,p);
   else if(pending!==MAX&&pending<special&&pending<obstruction&&pending<stop){flags(actor,actor.flags|16);flags(actor,pending<=f(actor.currentSpeed)?actor.flags|1:actor.flags&0xfffffffe);flags(actor,actor.flags&0xffe3fffb);actor.stopDistance174=pending;}
   else if(special!==MAX&&special<pending&&special<obstruction&&special<stop){flags(actor,(actor.flags&0xffe3ffeb)|1);actor.stopDistance174=special;}
   else if(stop!==MAX&&stop<special&&stop<obstruction&&stop<pending)destination(actor,stop,p);
   else fallback(state,actor,common,record,path,direction,laneCount,scratch,p);
  }
  Object.assign(actor,nativeVehicleSpeedRequest({flags:actor.flags,currentSpeed:actor.currentSpeed,rate:actor.attribute38,stopDistance:actor.stopDistance174,thresholdDistance:actor.field164,desiredSpeed:common.maxSpeed,delta:state.delta}));
  const lookahead=p?.lookahead!==undefined?call(p,'lookahead',record,actor):nativeVehicleSpeedLookahead(state,record,actor,p);if(!finite(lookahead?.speed)||!finite(lookahead.distance))throw Error('Original road speed lookahead required');
  Object.assign(actor,nativeVehicleSpeedLimits({currentSpeed:actor.currentSpeed,delta:state.delta,rate:actor.attribute38,desiredSpeed:common.maxSpeed,lookaheadSpeed:lookahead.speed,lookaheadDistance:lookahead.distance,storedLimitSpeed:actor.field190,storedLimitDistance:actor.field18c},{flags:actor.flags,targetSpeed:actor.targetSpeed,speedChange:actor.speedChange}));
  if(!(actor.flags&0x400000)){
   const update=side=>{const entry=scratch[side];entry.actor=actor;entry.id=record.agentId;entry.parameter=f(direction===0?Math.min(f(record.previousParameter),entry.limit):Math.max(f(record.previousParameter),entry.limit));};
   const current=lane(actor),previous=lane(actor,0);update(current);if(current!==previous)update(previous);
  }
 }
}

export function nativePlanCarRoadStorage(state,queue,path,direction,laneCount,providers){
 if(!Array.isArray(queue))throw Error('Original raw public-road queue required');
 return nativePlanCarRoadQueue(state,queue.map(nativeCarQueueRecordView),path,direction,laneCount,providers);
}
