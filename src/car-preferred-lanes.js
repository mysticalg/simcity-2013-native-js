import {nativeLaneDistanceAt} from './lane-distance.js';
import {nativeCarCrossRoadBlocker} from './car-road-clearance.js';
import {nativeCarRoadObstruction} from './car-road-obstruction.js';
import {nativeTryCarRoadLaneChange} from './vehicle-road-planning.js';
import {nativeBeginCarLaneChange} from './car-lane-change.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativeDetermineCarPreferredLane} from './car-route-preferred-lane.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original preferred-lane consumer required: '+key);return p[key](...args);};
const bool=value=>{if(typeof value!=='boolean')throw Error('Original preferred-lane predicate required');return value;};
function lane(actor,index=2){const value=actor.laneBytes?.[index];if(!Number.isInteger(value)||value<0||value>255||(value<<24>>24)<0||(value<<24>>24)>3)throw Error('Original preferred-lane byte required');return value<<24>>24;}
function preferred(actor){const value=actor.field1d3;if(!Number.isInteger(value)||value<0||value>255)throw Error('Original raw preferred-lane byte required');return value<<24>>24;}
function getActor(p,id){const value=call(p,'getOrCreateActor',id);if(!word(value?.flags))throw Error('Original preferred-lane actor required');return value;}
const flags=(actor,value)=>{actor.flags=value>>>0;};
function begin(state,actor,id,path,right,p){const key=right?'beginRightLaneChange':'beginLeftLaneChange';if(p[key]!==undefined)call(p,key,actor,id,path);else nativeBeginCarLaneChange(state,actor,id,path,right,p);}
function tryLane(state,record,actor,next,path,direction,scratch,p){return p.tryPreferredLane!==undefined?bool(call(p,'tryPreferredLane',record,actor,next,path,direction,scratch)):nativeTryCarRoadLaneChange(state,record,actor,next,path,direction,scratch,p);}
// Complete734ab0 left-only wrapper, including persistent native controlbit64.
export function nativeTryPreferredLeftLane(state,record,actor,path,direction,scratch,p){if(lane(actor)===0||(actor.controlByte&64))return false;const result=tryLane(state,record,actor,lane(actor)-1,path,direction,scratch,p);actor.controlByte|=64;return result;}

// Complete734b80 ordinary public queue owner. Source7227d0 calculates the
// preferred byte from actual route transitions; it remains a real required
// consumer until that separate kernel is bound, never an always-right rule.
export function nativePrepareCarPreferredLanes(state,records,path,direction,laneCount,p){
 if(!Array.isArray(records)||records.length>100000||!signed(path)||path<0||![0,1].includes(direction)||!Number.isInteger(laneCount)||laneCount<0||laneCount>4||!finite(state?.distance2a4))throw Error('Original preferred-lane queue state required');
 const bounds=state.laneIntervals?.[path]?.[direction===0?'maximum':'minimum'];if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(finite))throw Error('Original preferred-lane directional bounds required');
 const scratch=bounds.map(limit=>({actor:null,id:-1,parameter:0,limit:f(limit)})),count=records.length;
 for(let index=0;index<count;index++){
  const record=records[index];if(!signed(record?.agentId))throw Error('Original preferred-lane record ID required');if(record.agentId===-1)continue;
  const id=record.agentId,actor=getActor(p,id);if(!Number.isInteger(actor.controlByte)||actor.controlByte<0||actor.controlByte>255||!finite(actor.currentSpeed)||!signed(actor.field1c0)||!Array.isArray(actor.reservations))throw Error('Original preferred-lane actor fields required');actor.controlByte&=0xbf;
  const update=()=>{for(const side of new Set([lane(actor),lane(actor,0)])){const cell=scratch[side];cell.actor=actor;cell.id=id;cell.parameter=f(direction===0?Math.min(f(record.previousParameter),cell.limit):Math.max(f(record.previousParameter),cell.limit));}};
  if(actor.flags&0x14237ea){update();continue;}
  let handled=false;
  if(actor.reservations.length&&(actor.flags&0x140000)){
   const reservation=actor.reservations[0];if(!word(reservation?.key))throw Error('Original preferred-lane reservation key required');const counter=call(p,'reservationCounter',reservation.key);
   if(counter===null){actor.reservations[0]=actor.reservations.at(-1);actor.reservations.pop();if(!actor.reservations.length)flags(actor,actor.flags&0xffebffff);}
   else{
    if(!Number.isInteger(counter.directionByte)||counter.directionByte<0||counter.directionByte>255)throw Error('Original preferred-lane counter direction required');const side=counter.directionByte<<24>>24,current=lane(actor),encoded=actor.rows?.[0]?.[0],pathFlags=state.pathStates?.[encoded>>1]?.flags;if(!Number.isInteger(encoded)||!word(pathFlags))throw Error('Original preferred-lane current path flags required');actor.field1d3=side===direction||((pathFlags&8)&&side===0)?((laneCount-1)&255):0;
    if(current!==preferred(actor)){flags(actor,actor.flags&0xffffbfff);if(preferred(actor)<current){if(nativeTryPreferredLeftLane(state,record,actor,path,direction,scratch,p))begin(state,actor,id,path,false,p);}else if(current+1<laneCount&&tryLane(state,record,actor,current+1,path,direction,scratch,p))begin(state,actor,id,path,true,p);}
    handled=true;
   }
  }
  if(!handled){
   const calculated=p.calculatePreferredLane!==undefined?bool(call(p,'calculatePreferredLane',actor)):nativeDetermineCarPreferredLane(state,actor,p);
   if(!calculated){flags(actor,actor.flags&0xffffbfff);}
   else if(lane(actor)===preferred(actor)||f(actor.currentSpeed)<=0){
    const blocker=actor.field1c0===-1?null:getActor(p,actor.field1c0);if(blocker&&(blocker.flags&0x40002))flags(actor,actor.flags&0xffffbfff);else flags(actor,actor.flags|0x4000);
   }else{
    const current=lane(actor),right=current<=preferred(actor),next=current+(right?1:-1),style=state.roadStyles?.[state.pathProfiles?.[path]?.styleIndex];if(!signed(style?.laneCount))throw Error('Original preferred-lane current style required');
    if(next<0||next>=laneCount)flags(actor,actor.flags|0x4000);
    else{
     const ahead=scratch[next],output={value:-1};let distance;
     if(ahead.id===-1)distance=p.roadObstruction!==undefined?call(p,'roadObstruction',record,actor,next,path,direction,output):nativeCarRoadObstruction(state,record,actor,next,path,direction,output,p);
     else distance=call(p,'followingObstruction',record,actor,ahead.actor,ahead.id,ahead.parameter,path,direction,output);
     if(!finite(distance)||!signed(output.value))throw Error('Original preferred-lane obstruction result required');
     const at=nativeLaneDistanceAt(state.primary?.[path]?.samples,record.previousParameter,direction),budget={value:200},rear=p.crossRoadBlocker!==undefined?call(p,'crossRoadBlocker',id,path,direction,next,at,budget,true):nativeCarCrossRoadBlocker(state,id,path,direction,next,at,budget,true,p);if(!signed(rear))throw Error('Original preferred-lane rear blocker required');
     let change=false,hold=false;
     if(distance===MAX){if(rear===-1)change=true;else{if(!(style.laneCount===3&&current===1)){const other=getActor(p,rear);flags(other,other.flags|0x8000);}hold=true;}}
     else if(rear===-1||rear===output.value){const other=getActor(p,output.value);if(other.flags&0x40002)hold=true;else if(style.laneCount===3&&current===1)hold=true;else flags(actor,actor.flags|0x14000);}
     else{
      const other=getActor(p,rear);flags(other,other.flags|0x8000);if(distance>0&&distance<f(state.distance2a4)&&f(other.currentSpeed)===0)change=true;else if(style.laneCount===3&&current===1)hold=true;else flags(actor,actor.flags|0x14000);
     }
     if(change)begin(state,actor,id,path,right,p);else if(hold)flags(actor,actor.flags|0x4000);
    }
   }
  }
  update();
 }
}
export function nativePrepareCarPreferredLaneStorage(state,queue,path,direction,laneCount,p){if(!Array.isArray(queue))throw Error('Original preferred-lane raw storage required');return nativePrepareCarPreferredLanes(state,queue.map(nativeCarQueueRecordView),path,direction,laneCount,p);}
