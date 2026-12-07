import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativeCarFindUnitPathBlocker} from './car-unit-attachment.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),MAX=f(3.4028234663852886e38);
// Private-graph phase of 0072d830, including real obstruction/continuation and
// original lane cursors. The remaining public-road phase for actor bit11 is
// explicit pending implementation, never replaced with an unobstructed result.
export function nativeCarUnitQueueObstruction(state,actor,record,source,scene,path,direction,providers){
 if(record?.agentId===-1)return MAX;
 if(!Number.isInteger(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!['field164','stopDistance174','field16c'].every(key=>finite(actor[key]))||!Array.isArray(actor.laneBytes)||actor.laneBytes.length!==3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255)||!finite(state?.distance2a4)||!Array.isArray(scene?.pathSamples)||!Number.isInteger(path)||path<0||path>=scene.pathSamples.length||![0,1].includes(direction)||!Array.isArray(source?.pathRows))throw Error('Original private queue lookahead required');
 const margin=f(f(state.distance2a4)+f(actor.field16c));let horizon=f(actor.field164);
 if(actor.flags&4){const distance=f(f(f(actor.stopDistance174)+f(state.distance2a4))+f(actor.field16c));if(distance>horizon)horizon=distance;}
 let start=f(record.previousParameter),offset=f(-margin),samples=scene.pathSamples[path],step=nativeLaneParameterAt(samples,f(nativeLaneDistanceAt(samples,start,direction)+horizon),direction),count=0;
 const lane=actor.laneBytes[2]<<24>>24;
 while(true){
  if(++count>100000)throw Error('Original private queue lookahead exceeds browser bound');
  samples=scene.pathSamples[path];const queue=source.pathRows[path]?.queues?.[direction];
  const blocker=nativeCarFindUnitPathBlocker(queue,samples,record.agentId,lane,direction,start,step.parameter,providers);
  if(blocker)return f((nativeLaneDistanceAt(samples,blocker.parameter,direction)-nativeLaneDistanceAt(samples,start,direction))+(blocker.extent+offset));
  if(step.overflow===0||(step.parameter!==0&&step.parameter!==1))return MAX;
  offset=f((nativeLaneDistanceAt(samples,step.parameter,direction)-nativeLaneDistanceAt(samples,start,direction))+offset);
  const next=nativeGraphNextAuthoredPath(scene.graph,path,direction^1);
  if(next===-1){
   if(!(actor.flags&(1<<11)))return MAX;
   throw Error('Original public-road continuation lookahead is not integrated');
  }
  path=next;start=direction;step=nativeLaneParameterAt(scene.pathSamples[path],step.overflow,direction);
 }
}
