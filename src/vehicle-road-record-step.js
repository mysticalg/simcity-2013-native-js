import {nativeVehicleLaneTravel,nativeVehicleRoadEntryTravel,nativeVehicleDestinationCurveTravel} from './vehicle-lane-motion.js';
import {nativeCarDestinationApproach} from './car-destination-approach.js';
import {nativeVehicleAdvanceFurther} from './vehicle-advance-further.js';
import {nativeVehicleRoadHandoff} from './vehicle-road-handoff.js';

// Ordinary 007339e0 record phase including 0072acd0. Queue insertion copies
// the record before the old entry becomes a negative marker. Scene, route
// refill and special-curve providers remain explicit, as in the source.
export function nativeVehicleStepRoadRecord(state,path,direction,samples,delta,context){
 const {agent,record,common}=state??{};
 if(!agent||!record||!common||!Number.isInteger(path)||path<0||path>16383||
    ![0,1].includes(direction)||!Number.isInteger(record.agentId)||record.agentId<0)
  throw Error('Original ordinary road record and common state required');
 if(record.previousParameter!==record.nextParameter)return;
 if(agent.flags&0x20000){
  const motion=nativeVehicleRoadEntryTravel({...agent,acceleration:agent.acceleration,elapsed:common.elapsed,lifetime:common.lifetime,delta});
  Object.assign(agent,{currentSpeed:motion.currentSpeed,stopCountdown:motion.stopCountdown,stoppedTime:motion.stoppedTime});common.elapsed=motion.elapsed;
  const outputs={removeOld:false,queueIdentity:-1,nextParameter:motion.nextParameter};
  if(motion.overflow>0)nativeVehicleRoadHandoff({agent,record,outputs,overflow:motion.overflow},context?.roadEntry);
  if(outputs.removeOld){record.agentId=-1;common.queueIdentity=outputs.queueIdentity;}
  else if(agent.flags&((1<<10)|(1<<17)|(1<<22))){agent.field178=outputs.nextParameter;if(agent.flags&(1<<10))record.nextParameter=outputs.nextParameter;}
  else record.nextParameter=outputs.nextParameter;
  return outputs;
 }
 const pose=state.pose;
 const move=agent.flags&0x400000?nativeVehicleDestinationCurveTravel:nativeVehicleLaneTravel;
 const motion=move({...agent,acceleration:agent.acceleration,elapsed:common.elapsed,lifetime:common.lifetime,
  parameter:record.previousParameter,direction,samples,delta,record,leftHandTraffic:pose?.leftHandTraffic,laneWidth:pose?.laneWidth});
 Object.assign(agent,{currentSpeed:motion.currentSpeed,stopCountdown:motion.stopCountdown,stoppedTime:motion.stoppedTime});
 common.elapsed=motion.elapsed;
 if(motion.field198!==undefined)Object.assign(agent,{flags:motion.flags,field198:motion.field198,angle194:motion.angle194});
 const outputs={removeOld:false,queueIdentity:-1,nextParameter:motion.nextParameter,overflow:motion.overflow};
 if(agent.flags&0x180000){const owner=context?.destination;if(!owner)throw Error('Original destination approach owner required');nativeCarDestinationApproach(owner.state,agent,record,common,motion.travel,outputs,owner.providers);}
 if(!outputs.removeOld&&outputs.overflow>0){
  if(agent.flags&0x400000){
   agent.flags=(agent.flags&0xffbfffff)>>>0;const p=context?.destination?.providers;
   if(typeof p?.reservationTarget!=='function'||!agent.reservations.length)throw Error('Original incoming destination target required');
   const target=p.reservationTarget(agent.reservations[0].key);
   if(target?.sinkIndex!==-1){if(typeof p.enterTarget!=='function')throw Error('Original destination unit-entry owner required');p.enterTarget(record.agentId,target);outputs.removeOld=true;}
  }else nativeVehicleAdvanceFurther({agent,record,outputs},path,direction,outputs.overflow,context);
 }
 if(outputs.removeOld){record.agentId=-1;common.queueIdentity=outputs.queueIdentity;}
 else if(agent.flags&0x400000)agent.field178=outputs.nextParameter;
 else record.nextParameter=outputs.nextParameter;
 return outputs;
}
