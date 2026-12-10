import {nativeVehicleLaneTravel,nativeVehicleRoadEntryTravel,nativeVehicleDestinationCurveTravel,nativeVehicleJunctionCurveTravel} from './vehicle-lane-motion.js';
import {nativeCarDestinationApproach} from './car-destination-approach.js';
import {nativeVehicleAdvanceFurther} from './vehicle-advance-further.js';
import {nativeVehicleRoadHandoff} from './vehicle-road-handoff.js';
import {nativeVehicleIntegrateSpeed} from './vehicle-speed-integration.js';
import {nativeCarPrepareStoppedTurn} from './car-stopped-turn.js';
import {nativeCarWaitAtJunction,nativeCarWaitTicketedJunction,nativeCarWaitSignalJunction} from './car-junction-waiting.js';
import {nativeCarMovingJunction} from './car-moving-junction.js';
import {nativeCarRefreshStoppedRoute} from './car-stopped-route-refresh.js';

function retainOutputs(agent,record,common,outputs){
 if(outputs.removeOld){record.agentId=-1;common.queueIdentity=outputs.queueIdentity;}
 else if(agent.flags&0x400){agent.field178=outputs.nextParameter;record.nextParameter=outputs.nextParameter;}
 else if(agent.flags&0x420000)agent.field178=outputs.nextParameter;
 else record.nextParameter=outputs.nextParameter;
}

// Ordinary 007339e0 record phase including 0072acd0. Queue insertion copies
// the record before the old entry becomes a negative marker. Scene, route
// refill and special-curve providers remain explicit, as in the source.
export function nativeVehicleStepRoadRecord(state,path,direction,samples,delta,context){
 const {agent,record,common}=state??{};
 if(!agent||!record||!common||!Number.isInteger(path)||path<0||path>16383||
    ![0,1].includes(direction)||!Number.isInteger(record.agentId)||record.agentId<0)
  throw Error('Original ordinary road record and common state required');
 if(record.previousParameter!==record.nextParameter)return;
 nativeCarRefreshStoppedRoute(agent,common,record,path,direction,context);
 let integrated;
 const lifecycle=context?.roadLifecycle;
 if(lifecycle&&((agent.flags&0x100)||(agent.flags&1)&&(agent.flags&0x40010)||!(agent.flags&0x420400)&&(agent.flags&0xe0))){
  integrated=nativeVehicleIntegrateSpeed({...agent,acceleration:agent.acceleration,elapsed:common.elapsed,delta});
  Object.assign(agent,{currentSpeed:integrated.currentSpeed,stopCountdown:integrated.stopCountdown,stoppedTime:integrated.stoppedTime});common.elapsed=integrated.elapsed;
  if((agent.flags&1)&&agent.currentSpeed<=.5){
   if(agent.flags&16)nativeCarPrepareStoppedTurn(lifecycle.state,agent,common,record,lifecycle.providers);
   else if(agent.flags&0x40000)throw Error('Original stopped target-entry phase required');
   else agent.currentSpeed=0;
  }
  integrated.currentSpeed=agent.currentSpeed;
  if(!(agent.flags&0x420400)&&(agent.flags&0xe0)){
   const outputs={removeOld:false,queueIdentity:-1,nextParameter:0,overflow:0};
   const wait=agent.flags&0x20?nativeCarWaitTicketedJunction:agent.flags&0x40?nativeCarWaitAtJunction:nativeCarWaitSignalJunction;
   wait(lifecycle.state,{record,actor:agent,common,outputs},path,direction,lifecycle.providers);
   retainOutputs(agent,record,common,outputs);return outputs;
  }
 }
 if(agent.flags&0x100){
  const stop=lifecycle?.providers?.specialStop;
  if(typeof stop!=='function')throw Error('Original pretravel special-curve stop owner required');
  const result=stop(record,agent,path,direction,0);if(typeof result!=='boolean')throw Error('Original pretravel special-stop Boolean required');
  if(!result)agent.flags=(agent.flags&0xfffffeff)>>>0;
 }
 if(agent.flags&0x20400){
  const move=agent.flags&0x400?nativeVehicleJunctionCurveTravel:nativeVehicleRoadEntryTravel;
  const motion=move({...agent,acceleration:agent.acceleration,angle194:agent.angle194,elapsed:common.elapsed,lifetime:common.lifetime,delta,record,leftHandTraffic:state.pose?.leftHandTraffic,laneWidth:state.pose?.laneWidth},integrated);
  Object.assign(agent,{currentSpeed:motion.currentSpeed,stopCountdown:motion.stopCountdown,stoppedTime:motion.stoppedTime});common.elapsed=motion.elapsed;
  if(motion.field198!==undefined)Object.assign(agent,{flags:motion.flags,field198:motion.field198,angle194:motion.angle194});
  const outputs={removeOld:false,queueIdentity:-1,nextParameter:motion.nextParameter};
  if(motion.overflow>0)nativeVehicleRoadHandoff({agent,record,outputs,overflow:motion.overflow},context?.roadEntry);
  retainOutputs(agent,record,common,outputs);
  return outputs;
 }
 const pose=state.pose;
 const move=agent.flags&0x400000?nativeVehicleDestinationCurveTravel:nativeVehicleLaneTravel;
 const motion=move({...agent,acceleration:agent.acceleration,angle194:agent.angle194,elapsed:common.elapsed,lifetime:common.lifetime,
  parameter:record.previousParameter,direction,samples,delta,record,leftHandTraffic:pose?.leftHandTraffic,laneWidth:pose?.laneWidth},integrated);
 Object.assign(agent,{currentSpeed:motion.currentSpeed,stopCountdown:motion.stopCountdown,stoppedTime:motion.stoppedTime});
 common.elapsed=motion.elapsed;
 if(motion.field198!==undefined)Object.assign(agent,{flags:motion.flags,field198:motion.field198,angle194:motion.angle194});
 const outputs={removeOld:false,queueIdentity:-1,nextParameter:motion.nextParameter,overflow:motion.overflow};
 if(agent.flags&0x180000){const owner=context?.destination;if(!owner)throw Error('Original destination approach owner required');nativeCarDestinationApproach(owner.state,agent,record,common,motion.travel,outputs,owner.providers);}
 if(!outputs.removeOld&&!(agent.flags&0x400000)&&(agent.flags&0x01000208)){
  if(!lifecycle)throw Error('Original moving junction state and providers required');
  nativeCarMovingJunction(lifecycle.state,{actor:agent,record,common,outputs},path,direction,lifecycle.providers);
 }
 if(!outputs.removeOld&&outputs.overflow>0){
  if(agent.flags&0x400000){
   agent.flags=(agent.flags&0xffbfffff)>>>0;const p=context?.destination?.providers;
   if(typeof p?.reservationTarget!=='function'||!agent.reservations.length)throw Error('Original incoming destination target required');
   const target=p.reservationTarget(agent.reservations[0].key);
   if(target?.sinkIndex!==-1){if(typeof p.enterTarget!=='function')throw Error('Original destination unit-entry owner required');p.enterTarget(record.agentId,target);outputs.removeOld=true;}
  }else nativeVehicleAdvanceFurther({agent,record,outputs},path,direction,outputs.overflow,context);
 }
 retainOutputs(agent,record,common,outputs);
 return outputs;
}
