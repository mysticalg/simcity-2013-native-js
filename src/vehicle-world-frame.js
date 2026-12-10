import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativePlanCarRoadStorage} from './vehicle-road-planning.js';
import {nativePlanCarUnitQueue} from './unit-queue-planning.js';
import {nativeVehicleStepRoadRecord} from './vehicle-road-record-step.js';
import {nativeMoveCarInboundUnitStorage} from './unit-arrival-movement.js';
import {nativeMoveCarOutboundUnitStorage} from './unit-departure-movement.js';
import {nativeVehicleCommitRoadPoses} from './vehicle-pose-commit.js';
import {nativeCommitCarUnitStorage} from './car-unit-pose-commit.js';
import {nativeVehicleRetireQueueEntries} from './vehicle-queue-retirement.js';
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const queue=q=>Array.isArray(q)&&q.length<=100000&&q.every(row=>Array.isArray(row)&&row.length===5&&row.every(word));

// The primary, secondary/junction and private-unit phases of00736080.
// Public road movement happens before private movement, then ALL public poses,
// then private poses. Calling the older road-only frame before unit movement
// would commit public poses too early and change same-frame attachment inputs.
// Prefix cleanup/sort/record preparation and the final waiting owner remain
// explicit real services; this wrapper never replaces them with empty callbacks.
export function nativeVehicleWorldFrame(state,delta){
 const {movement,unitPathState,providers,services,context}=state??{};
 if(!finite(delta)||delta<0||!movement||!Array.isArray(movement.primary)||!Array.isArray(movement.secondary)||movement.primary.length>16384||movement.secondary.length>16384||!(unitPathState?.sourceStates instanceof Map)||!providers||['getActor','getCommon','unitForIndex','isUnitPresent'].some(key=>typeof providers[key]!=='function')||!services||['beforePlanning','afterPrivatePoses'].some(key=>typeof services[key]!=='function')||!services.retirement||['attempts','drawIndex','removeAgent'].some(key=>typeof services.retirement[key]!=='function')||!context)throw Error('Original complete ordinary/private frame owners required');
 const sources=()=>[...unitPathState.sourceStates];
 for(const pool of[movement.primary,movement.secondary])for(const road of pool)if(!road||!Array.isArray(road.queues)||road.queues.length!==2||!road.queues.every(queue))throw Error('Original world frame public queues required');
 for(const[unit,source]of sources())if(!Number.isInteger(unit)||unit<0||!Array.isArray(source.pathRows)||source.pathRows.some(row=>!Array.isArray(row.queues)||row.queues.length!==2||!row.queues.every(queue)))throw Error('Original world frame private queues required');
 if(movement.roadStyles!==unitPathState.roadStyles||movement.identity30!==unitPathState.identity30||movement.leftHandTraffic!==unitPathState.leftHandTraffic)throw Error('Original public/private views must share one handler style/side/identity owner');
 movement.delta=Math.fround(delta);const privateState={...movement,...unitPathState,delta:movement.delta,distance2a4:movement.distance2a4};services.beforePlanning();
 // 00735300 public planning precedes 0072f5f0 private planning.
 for(const[path,road]of movement.primary.entries())for(const direction of[0,1])if(road.queues[direction].length){const style=movement.roadStyles?.[movement.pathProfiles?.[path]?.styleIndex];nativePlanCarRoadStorage(movement,road.queues[direction],path,direction,style?.laneCount,providers);}
 for(const[path,road]of movement.secondary.entries())for(const direction of[0,1])if(road.queues[direction].length){const style=movement.roadStyles?.[movement.pathProfiles?.[path]?.styleIndex];nativePlanCarRoadStorage(movement,road.queues[direction],path,direction,style?.laneCount,providers);}
 for(const[unit,source]of sources()){const present=providers.isUnitPresent(unit);if(typeof present!=='boolean')throw Error('Original unit presence result required');if(!present)continue;const record=providers.unitForIndex(unit);for(const[path,row]of source.pathRows.entries())for(const direction of[0,1])if(row.queues[direction].length)nativePlanCarUnitQueue(privateState,row.queues[direction].map(nativeCarQueueRecordView),source,record,path,direction,providers);}
 // 007339e0 all public movement, with source vector-end snapshots.
 for(const[path,road]of movement.primary.entries())for(const direction of[0,1]){const records=road.queues[direction],count=records.length;for(let i=0;i<count;i++){const record=nativeCarQueueRecordView(records[i]);if(record.agentId<0||record.previousParameter!==record.nextParameter)continue;nativeVehicleStepRoadRecord({record,agent:providers.getActor(record.agentId),common:providers.getCommon(record.agentId),pose:road.pose},path,direction,road.samples,movement.delta,context);}}
 //736406 uses the same7339E0 owner and the primary road's profile for
 //secondary rows. Its equal-cursor guard still applies after initial entry.
 for(const[path,road]of movement.secondary.entries())for(const direction of[0,1]){const records=road.queues[direction],count=records.length,primary=movement.primary[path];for(let i=0;i<count;i++){const record=nativeCarQueueRecordView(records[i]);if(record.agentId<0||record.previousParameter!==record.nextParameter)continue;nativeVehicleStepRoadRecord({record,agent:providers.getActor(record.agentId),common:providers.getCommon(record.agentId),pose:primary.pose},path,direction,primary.samples,movement.delta,context);}}
 // Native private rows move inbound then outbound at each path.
 for(const[unit,source]of sources()){const count=source.pathRows.length;for(let path=0;path<count;path++){const row=unitPathState.sourceStates.get(unit)?.pathRows[path];if(!row)break;if(row.queues[0].length)nativeMoveCarInboundUnitStorage(privateState,row.queues[0],path,providers);const outbound=unitPathState.sourceStates.get(unit)?.pathRows[path];if(outbound?.queues[1].length)nativeMoveCarOutboundUnitStorage(movement,outbound.queues[1],path,providers);}}
 let submitted=0;
 for(const[path,road]of movement.primary.entries())for(const direction of[0,1]){
  const records=road.queues[direction];if(!records.length)continue;
  const result=nativeVehicleCommitRoadPoses({...road.pose,direction,records:records.map(nativeCarQueueRecordView),getAgent:providers.getActor,getCommon:providers.getCommon});submitted++;
  if(result){const attempts=services.retirement.attempts(path,direction);if(!Number.isInteger(attempts)||attempts<0)throw Error('Original retirement attempt count required');nativeVehicleRetireQueueEntries(records,attempts===0?1:attempts,{drawIndex:limit=>services.retirement.drawIndex(limit,path,direction),removeAgent:id=>services.retirement.removeAgent(id,path,direction)});}
 }
 //The native secondary pose pass deliberately ignores72AE80's Boolean;
 //only primary queues run the following over-budget retirement policy.
 for(const[path,road]of movement.secondary.entries())for(const direction of[0,1])if(road.queues[direction].length){nativeVehicleCommitRoadPoses({...movement.primary[path].pose,direction,records:road.queues[direction].map(nativeCarQueueRecordView),getAgent:providers.getActor,getCommon:providers.getCommon});submitted++;}
 for(const[unit,source]of sources()){const count=source.pathRows.length;for(let path=0;path<count;path++)for(const direction of[0,1]){const current=unitPathState.sourceStates.get(unit)?.pathRows[path];if(current?.queues[direction].length)nativeCommitCarUnitStorage(privateState,current.queues[direction],path,direction,providers);}}
 services.afterPrivatePoses();return {publicPoseQueues:submitted,privateSources:unitPathState.sourceStates.size};
}
