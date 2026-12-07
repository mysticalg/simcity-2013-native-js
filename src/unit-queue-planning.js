import {nativePrepareCarQueueRecord} from './car-queue-preparation.js';
import {nativeCarUnitExitStopDistance} from './unit-exit-stop-distance.js';
import {nativeCarUnitQueueObstruction} from './unit-queue-obstruction.js';
import {nativeCarAddUnitWait} from './car-unit-attachment.js';
import {nativeAttemptCarArrival} from './car-arrival.js';
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,MAX=f(3.4028234663852886e38);
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original unit queue consumer required: '+key);return p[key](...args);};
const bool=value=>{if(typeof value!=='boolean')throw Error('Original unit queue predicate required');return value;};
const rawWord=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0xffffffff;
function consumeSpawn(common,id,p){
 const index=call(p,'transactionUnitIndex',id,16);if(!signed(index))throw Error('Original visual source reference required');if(index<0)return false;
 const unit=call(p,'visualUnitForIndex',index);if(unit===null)return false;
 const sink=call(p,'sinkForIndex',common.sinkIndex);if(!word(sink?.identity))throw Error('Original visual source sink required');
 const pose=call(p,'consumeSpawnPose',unit,sink.identity);if(pose===undefined)throw Error('Original optional spawn consumer result required');return pose!==null;
}
// Complete 0072f5f0 control and arithmetic. Allocation, scene lifetime,
// optional special spawn-curve construction and arrival remain actual owner
// interfaces. Default preparation, private obstruction and exit bodies execute
// their recovered instructions; unported public lookahead refuses explicitly.
export function nativePlanCarUnitQueue(state,records,source,unit,path,direction,providers){
 if(!Array.isArray(records)||records.length>100000||!signed(path)||![0,1].includes(direction)||!finite(state?.delta)||state.delta<0||!finite(state.distance2a4)||typeof providers?.getActor!=='function'||typeof providers.getCommon!=='function'||typeof providers.resolveUnitSceneForUnit!=='function')throw Error('Original unit queue planning state required');
 const count=records.length;
 for(let index=0;index<count;index++){
  const record=records[index];if(!signed(record?.agentId))throw Error('Original unit queue agent record required');
  if(providers.prepareRecord!==undefined)call(providers,'prepareRecord',record,path,direction);else nativePrepareCarQueueRecord(state,record,path,direction,providers);
  if(record.agentId<0)continue;
  const actor=providers.getActor(record.agentId),common=providers.getCommon(record.agentId);
  if(!word(actor?.flags)||!rawWord(actor.sourceDefinition48)||!rawWord(actor.sourceInstance54)||!finite(common?.maxSpeed))throw Error('Original resolved unit queue actor required');
  const scene=providers.resolveUnitSceneForUnit(unit,actor.sourceDefinition48,actor.sourceInstance54);if(scene===null)continue;
  if(!Array.isArray(scene?.pathSamples))throw Error('Original unit queue scene required');
  if(path<0||path>=scene.pathSamples.length){
   if(direction===0){const arrived=providers.attemptArrival!==undefined?bool(call(providers,'attemptArrival',actor,common,record.agentId)):nativeAttemptCarArrival(actor,common,record.agentId,providers);if(!arrived)call(providers,'requestRemoval',record.agentId);}
   else nativeCarAddUnitWait(state,source,actor,common,record.agentId);
   record.agentId=-1;continue;
  }
  if(!(actor.flags&2)){
   const obstruction=providers.unitObstruction!==undefined?call(providers,'unitObstruction',actor,record,source,scene,path,direction):nativeCarUnitQueueObstruction(state,actor,record,source,scene,path,direction,providers);
   const boundary=!(actor.flags&(1<<11))&&direction===1?nativeCarUnitExitStopDistance(state,actor,record,scene,path,direction):MAX;
   if(!finite(obstruction)||!finite(boundary))throw Error('Original finite unit queue stop distances required');
   if(obstruction!==MAX&&obstruction<boundary){actor.flags=((actor.flags&0xffffffef)|5)>>>0;actor.stopDistance174=f(obstruction);}
   else if(boundary!==MAX&&boundary<obstruction){actor.flags=((actor.flags&0xfffffffb)|0x11)>>>0;actor.stopDistance174=f(boundary);}
   else actor.flags=(actor.flags&0xffffffea)>>>0;
  }else{
   actor.flags=(actor.flags|1)>>>0;
   if(!consumeSpawn(common,record.agentId,providers)){
    actor.flags=(actor.flags&0xfffffffd)>>>0;
    const constructed=bool(call(providers,'buildUnitSpawnCurve',record,path,direction));
    if(constructed)actor.flags=(actor.flags|0x800000)>>>0;
    record.previousParameter=record.nextParameter=constructed?0:1;
   }
  }
  if(!['currentSpeed','attribute34','attribute38','inverse38'].every(key=>finite(actor[key])))throw Error('Original unit queue speed attributes required');
  const speed=f(actor.currentSpeed),delta=f(state.delta),rate=f(actor.attribute38);
  if(!(actor.flags&1)){actor.targetSpeed=f(common.maxSpeed);actor.speedChange=mul(delta,rate);continue;}
  actor.targetSpeed=0;let reduction=speed===0?0:rate;
  if(speed!==0){
   if(!finite(actor.stopDistance174))throw Error('Original unit queue stopping distance required');
   const distance=f(actor.stopDistance174);
   if(distance>0){
    const next=Math.min(add(mul(f(actor.attribute34),delta),speed),f(common.maxSpeed)),threshold=add(mul(mul(mul(f(actor.inverse38),speed),speed),.5),mul(delta,next));
    if(distance>threshold){actor.flags=(actor.flags&0xfffffffe)>>>0;actor.targetSpeed=f(common.maxSpeed);}
    else reduction=f(mul(speed,speed)/mul(distance,2));
   }
  }
  if(reduction>rate)reduction=rate;const change=mul(delta,reduction);actor.speedChange=change>speed?speed:change;
 }
}
