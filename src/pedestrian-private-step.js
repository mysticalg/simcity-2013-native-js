import {nativeIntegratePedestrianMode3} from './pedestrian-mode3-integration.js';
import {nativeStepPedestrianVelocity} from './pedestrian-velocity.js';

const f=Math.fround;
const finite=value=>Number.isFinite(value)&&Number.isFinite(f(value));

// 0074e0c0 private-path record step with the genuinely selected motion mode3.
// Current canonical record, motion-mode and force construction are owned by
// their source registries. 74c9d0 movement precedes 73d280 velocity integration
// over the consumed time, which is important at a path boundary.
export function nativeStepPrivatePedestrianMode3(common,actor,delta,providers){
 if(!finite(delta)||typeof providers?.currentRecord!=='function'||
    typeof providers?.motionMode!=='function'||typeof providers?.prepareSteering!=='function'||
    typeof providers?.integrationOwners!=='function')throw Error('Original private pedestrian record and steering owners required');
 const record=providers.currentRecord(actor);
 if(record===null)return 0;
 if(!Number.isInteger(record?.agentId)||record.agentId< -0x80000000||record.agentId>0x7fffffff)
  throw Error('Original current private pedestrian record required');
 if(record.agentId<0)return 0;
 delta=f(delta);
 let remaining=delta;
 if(delta>0){
  const mode=providers.motionMode(actor);
  if(mode!==3)throw Error('Original private pedestrian motion mode3 required');
  providers.prepareSteering(common,actor,record,delta,mode);
  const encoded=actor.encodedPath88;
  if(!Number.isInteger(encoded)||encoded<0||encoded>0x7fffffff)
   throw Error('Original encoded pedestrian motion path required');
  //74E060's immutable D26D38 threshold precedes all geometry/record work.
  remaining=delta<2**-16?0:nativeIntegratePedestrianMode3(actor,record,encoded>>1,encoded&1,delta,
   providers.integrationOwners(actor,record));
  nativeStepPedestrianVelocity(actor,f(delta-remaining),mode);
 }
 return record.agentId<0?0:remaining;
}
