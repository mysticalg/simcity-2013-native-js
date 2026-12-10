import {nativeLaneDistanceAt,nativeLaneCurveSamples} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativeCarOutsideLaneInterval} from './car-road-clearance.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original reserved-distance consumer required: '+key);return p[key](...args);};
//Complete00724390. Cached roads through row11 then authored continuations,
//real current/next node-edge projections and source curve lifetime are kept
//in their original order. The stationary branch reads retained+1A0 only.
export function nativeCarReservedDistance(state,actor,common,record,parameter,targetPath,targetDirection,path,direction,p={}){
 if(!word(actor?.flags)||!finite(actor.currentSpeed))throw Error('Original reserved-distance actor required');
 if(f(actor.currentSpeed)<=0){if(!finite(actor.field1a0))throw Error('Original retained reservation distance is unwritten');return f(actor.field1a0);}
 if(!signed(common?.sinkIndex)||!signed(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!finite(parameter)||!signed(targetPath)||targetPath<0||![0,1].includes(targetDirection)||!signed(path)||path<0||![0,1].includes(direction)||!finite(actor.field16c)||!byte(actor.controlByte))throw Error('Original moving reservation traversal required');
 call(p,'contextForSink',common.sinkIndex,true);
 let lane=actor.laneBytes?.[2];if(!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original reserved-distance lane required');
 const samples=path=>state?.primary?.[path]?.samples,pathFlags=path=>{const value=state?.pathStates?.[path]?.flags;if(!byte(value))throw Error('Original reserved-distance road flags required');return value;};
 const savedCurve=Array.isArray(actor.curve)?actor.curve.map(point=>[...point]):null;let changed=false,curvePhase=!!(actor.flags&0x400);
 const finish=distance=>{if(changed&&(actor.flags&0x420400)){if(savedCurve===null)throw Error('Original retained reservation curve owner required');actor.curve=savedCurve;actor.curveSamples=nativeLaneCurveSamples(savedCurve);}return f(distance);};
 const futureLane=index=>p.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,index):nativeCarLaneAtCachedPath(state,actor,record.agentId,index,p);
 let start=f(record.previousParameter),end=direction^1,accumulated=f(-f(actor.field16c)),index=1;
 if(curvePhase){if(!finite(actor.field178))throw Error('Original retained reservation curve cursor required');start=f(actor.field178);end=1;accumulated=f(accumulated-nativeLaneDistanceAt(actor.curveSamples,start,0));}
 while(true){
  if(index>100000)throw Error('Original reserved-distance traversal exceeds browser bound');
  const boundary=state?.laneIntervals?.[path]?.[direction===0?'maximum':'minimum']?.[lane];
  if(!finite(boundary))throw Error('Original reserved-distance lane boundary required');
  const bound=f(boundary);
  let found=false;
  if(!curvePhase){
   if(direction===0?bound<end:end<bound)end=f(direction===0?bound+1/65536:bound-1/65536);
   if(targetPath===path&&(direction===0?start<=f(parameter)&&f(parameter)<=end:end<=f(parameter)&&f(parameter)<=start)){
    const flags=pathFlags(path);found=actor.controlByte&4?targetDirection===direction||!!(flags&8):!!(flags&2)||targetDirection===direction;
    if(found&&f(parameter)!==-1)accumulated=f((nativeLaneDistanceAt(samples(path),parameter,direction)-nativeLaneDistanceAt(samples(path),start,direction))+accumulated);
   }
  }
  let next,side;
  if(index<12){const encoded=p.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);if(!signed(encoded))throw Error('Original retained reservation cached path required');next=encoded>>1;side=encoded&1;}
  else{next=nativeGraphNextAuthoredPath(state.roadGraph,path,direction^1);side=direction;}
  if(found)return finish(accumulated);
  if(next===-1)return finish(MAX);
  if(!curvePhase){
   accumulated=f(f(nativeLaneDistanceAt(samples(path),bound===0||bound===1?end:bound,direction)-nativeLaneDistanceAt(samples(path),start,direction))+accumulated);
   if(bound===0||bound===1){start=side;end=side^1;path=next;direction=side;index++;continue;}
   if(!nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,end,lane))return finish(MAX);
  }
  const controls=p.buildNodeCurve!==undefined?call(p,'buildNodeCurve',path,direction,next,side,record,actor,0):nativeCarJunctionCurve(state,path,direction,next,side,record,actor,p);
  if(controls!==undefined)actor.curve=controls;actor.curveSamples=nativeLaneCurveSamples(actor.curve);curvePhase=false;changed=true;
  const curveLength=f(actor.curveSamples[9]);
  if(bound===0||bound===1){accumulated=f(curveLength+accumulated);start=side;end=side^1;path=next;direction=side;index++;continue;}
  const tail=f(nativeLaneDistanceAt(samples(path),direction^1,direction)-nativeLaneDistanceAt(samples(path),bound,direction)),nextLane=futureLane(index-1);
  if(!Number.isInteger(nextLane)||nextLane<0||nextLane>3)throw Error('Original retained reservation future lane required');
  const nextBound=state?.laneIntervals?.[next]?.[side===0?'oppositeMinimum':'oppositeMaximum']?.[nextLane];if(!finite(nextBound))throw Error('Original retained reservation opposite boundary required');
  const nextStart=f(nextBound),head=nativeLaneDistanceAt(samples(next),nextStart,side),ratio=tail===0?1:f(curveLength/f(head+tail));if(!finite(ratio))throw Error('Original retained reservation projection ratio is nonfinite');
  if(targetPath===path&&(direction===0?bound<=f(parameter):f(parameter)<=bound)){
   found=targetDirection===direction||(!(actor.controlByte&4)&&!(pathFlags(next)&8)&&!!(pathFlags(targetPath)&2));
   if(found&&f(parameter)!==-1)return finish((nativeLaneDistanceAt(samples(path),parameter,direction)-nativeLaneDistanceAt(samples(path),bound,direction))*ratio+accumulated);
  }
  if(targetPath===next&&(side===0?f(parameter)<=nextStart:nextStart<=f(parameter))&&(!(actor.controlByte&4)&&!!(pathFlags(targetPath)&2)||targetDirection===side)){
   found=true;if(f(parameter)!==-1)return finish((nativeLaneDistanceAt(samples(next),parameter,side)+tail)*ratio+accumulated);
  }
  accumulated=f(curveLength+accumulated);if(found)return finish(accumulated);
  lane=futureLane(index-1);if(!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original retained reservation continued lane required');
  start=nextStart;end=side^1;path=next;direction=side;index++;
 }
}
