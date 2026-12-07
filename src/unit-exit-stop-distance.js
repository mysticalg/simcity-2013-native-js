import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),MAX=f(3.4028234663852886e38);
// Complete 0071e050. A finite result marks an authored path endpoint reached
// within the lookahead. An interior horizon yields the original MAX sentinel.
// All distance tables and continuation topology belong to this unit's scene.
export function nativeCarUnitExitStopDistance(state,actor,record,scene,path,direction){
 if(!finite(state?.distance2a4)||!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!finite(actor.field16c)||!finite(actor.field164))throw Error('Original unit exit lookahead state required');
 if(actor.flags&4)return MAX;
 if(!finite(record?.previousParameter)||!Number.isInteger(path)||path<0||![0,1].includes(direction)||!Array.isArray(scene?.pathSamples)||path>=scene.pathSamples.length)throw Error('Original unit exit path scene required');
 const extent=f(f(actor.field164)-f(state.distance2a4));let start=f(record.previousParameter),result=f(-f(actor.field16c)),samples=scene.pathSamples[path],remaining=f(nativeLaneDistanceAt(samples,start,direction)+extent),count=0;
 do{
  if(++count>100000)throw Error('Original unit exit traversal exceeds browser bound');
  const step=nativeLaneParameterAt(samples,remaining,direction);remaining=step.overflow;
  // The source retains this subtraction/addition in x87 until one Float store.
  result=f(nativeLaneDistanceAt(samples,step.parameter,direction)-nativeLaneDistanceAt(samples,start,direction)+result);
  if(remaining===0&&step.parameter!==(direction===0?1:0))result=MAX;
  const next=nativeGraphNextAuthoredPath(scene.graph,path,direction^1);if(next===-1)break;
  path=next;start=direction;samples=scene.pathSamples[path];
 }while(remaining>0);
 return result;
}
