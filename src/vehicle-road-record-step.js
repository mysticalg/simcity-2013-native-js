import {nativeVehicleLaneTravel} from './vehicle-lane-motion.js';
import {nativeVehicleAdvanceFurther} from './vehicle-advance-further.js';

// Ordinary 007339e0 record phase including 0072acd0. Queue insertion copies
// the record before the old entry becomes a negative marker. Scene, route
// refill and special-curve providers remain explicit, as in the source.
export function nativeVehicleStepRoadRecord(state,path,direction,samples,delta,context){
 const {agent,record,common}=state??{};
 if(!agent||!record||!common||!Number.isInteger(path)||path<0||path>16383||
    ![0,1].includes(direction)||!Number.isInteger(record.agentId)||record.agentId<0)
  throw Error('Original ordinary road record and common state required');
 if(record.previousParameter!==record.nextParameter)return;
 const motion=nativeVehicleLaneTravel({...agent,elapsed:common.elapsed,lifetime:common.lifetime,
  parameter:record.previousParameter,direction,samples,delta});
 Object.assign(agent,{currentSpeed:motion.currentSpeed,stopCountdown:motion.stopCountdown,stoppedTime:motion.stoppedTime});
 common.elapsed=motion.elapsed;
 const outputs={removeOld:false,queueIdentity:-1};
 if(motion.overflow>0)nativeVehicleAdvanceFurther({agent,record,outputs},path,direction,motion.overflow,context);
 if(outputs.removeOld){record.agentId=-1;common.queueIdentity=outputs.queueIdentity;}
 else record.nextParameter=motion.nextParameter;
 return outputs;
}
