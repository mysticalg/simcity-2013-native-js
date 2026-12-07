import {nativeVehicleLaneMotion} from './vehicle-lane-motion.js';
import {nativeVehicleCommitRoadPoses} from './vehicle-pose-commit.js';

// Recovered ordinary-road phases 007339e0 -> 0072ae80, ordered by 00736080.
// Call after original speed/route planning, with actual agent/common records.
// This does not manufacture trips, planning fields, route continuations or
// orientation defaults. Unsupported expiry/overflow/flags remain explicit.
export function nativeVehicleStepRoadQueue(state, delta) {
  if (!Array.isArray(state?.records) || state.records.length > 100000 ||
      typeof state.getAgent !== 'function' || typeof state.getCommon !== 'function' ||
      !Number.isFinite(delta) || !Number.isFinite(Math.fround(delta)) || delta < 0)
    throw Error('Original vehicle queue, record providers and delta required');
  for (const record of state.records) {
    if (!Number.isInteger(record?.agentId) || record.agentId < -0x80000000 || record.agentId > 0x7fffffff)
      throw Error('Original lane agent identity required');
    // Source skips already pending movement and negative queue markers.
    if (record.previousParameter !== record.nextParameter || record.agentId < 0) continue;
    const agent = state.getAgent(record.agentId), common = state.getCommon(record.agentId);
    if (!agent || !common) throw Error('Original vehicle agent/common record required');
    if(agent.flags&0x180000)throw Error('Original destination approach-aware road frame required');
    const motion = nativeVehicleLaneMotion({...agent,flags: agent.flags, samples: state.samples,
      parameter: record.previousParameter, direction: state.direction, delta,
      currentSpeed: agent.currentSpeed, targetSpeed: agent.targetSpeed,
      speedChange: agent.speedChange, acceleration: agent.acceleration,
      stopCountdown: agent.stopCountdown, stoppedTime: agent.stoppedTime,
      elapsed: common.elapsed, lifetime: common.lifetime,record,leftHandTraffic:state.leftHandTraffic,laneWidth:state.laneWidth});
    agent.currentSpeed = motion.currentSpeed;
    agent.stoppedTime = motion.stoppedTime;
    agent.stopCountdown = motion.stopCountdown;
    common.elapsed = motion.elapsed;
    if(motion.field198!==undefined)Object.assign(agent,{flags:motion.flags,field198:motion.field198,angle194:motion.angle194});
    record.nextParameter = motion.nextParameter;
  }
  return nativeVehicleCommitRoadPoses(state);
}
