import {nativeLaneDistanceAt,nativeLaneParameterAt,nativeLaneCurveSamples} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarReserveOnRoad} from './car-route-reservations.js';
import {nativeCarOutsideLaneInterval} from './car-road-clearance.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original destination traversal consumer required: '+key);return p[key](...args);};
// Read-only Float at 00d26ab4 in the pinned original executable. This moves
// a clamped query just beyond its lane boundary; it is not a route tolerance.
const BOUNDARY_STEP=1/65536;
//Complete00727E50. Public lanes and temporary node curves share the original
//destination registrations and reservation counters. Curve publication and
//restoration follow source flags; ordinary actors retain the last lookahead
//curve, while active entry/turn/destination actors restore their saved curve.
export function nativeCarDestinationDistance(actor,traversal){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!finite(actor.currentSpeed))throw Error('Original destination-query actor state required');
 if(actor.flags&((1<<17)|(1<<22))||f(actor.currentSpeed)<=0)return MAX;
 if(!traversal)throw Error('Original moving-road destination traversal required');
 const {state,common,record,providers:p}=traversal;let {path,direction}=traversal;
 if(!signed(common?.sinkIndex)||!signed(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!signed(path)||path<0||![0,1].includes(direction)||!finite(actor.field16c)||!finite(actor.field164))throw Error('Original moving-road destination traversal required');
 const context=call(p,'contextForSink',common.sinkIndex,true);
 let lane=actor.laneBytes?.[2];if(!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original destination lane byte required');
 const samples=path=>state?.primary?.[path]?.samples;
 let curvePhase=!!(actor.flags&0x400),changed=false;
 const savedCurve=Array.isArray(actor.curve)?actor.curve.map(point=>[...point]):null;
 const finish=value=>{if(changed&&(actor.flags&0x420400)){if(savedCurve===null)throw Error('Original retained destination curve owner required');actor.curve=savedCurve;actor.curveSamples=nativeLaneCurveSamples(savedCurve);}return f(value);};
 const futureLane=at=>p?.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,at):nativeCarLaneAtCachedPath(state,actor,record.agentId,at,p);
 const reserve=(which,side,start,end)=>{
  const value=p?.reserveOnRoad!==undefined?call(p,'reserveOnRoad',context,actor,which,side,start,end,true):nativeCarReserveOnRoad(state,context,actor,which,side,start,end,true,p);
  if(!finite(value))throw Error('Original destination reservation result required');return f(value);
 };
 let start=0,accumulated=f(-f(actor.field16c)),index=1,end,remaining;
 if(curvePhase){
  if(!finite(actor.field178))throw Error('Original destination curve cursor required');const at=nativeLaneDistanceAt(actor.curveSamples,actor.field178,0);
  accumulated=f(accumulated-at);remaining=f(at+f(actor.field164));
 }else{
  start=f(record.previousParameter);({parameter:end,overflow:remaining}=nativeLaneParameterAt(samples(path),f(nativeLaneDistanceAt(samples(path),start,direction)+f(actor.field164)),direction));
 }
 while(index<100000){
  const boundary=state?.laneIntervals?.[path]?.[direction===0?'maximum':'minimum']?.[lane];
  if(!finite(boundary))throw Error('Original destination lane boundary required');
  const bound=f(boundary);
  if(!curvePhase&&(direction===0?bound<end:end<bound)){
   const before=nativeLaneDistanceAt(samples(path),end,direction),at=nativeLaneDistanceAt(samples(path),bound,direction);
   remaining=f((before-at)+remaining);end=f(direction===0?bound+BOUNDARY_STEP:bound-BOUNDARY_STEP);
  }
  if(!curvePhase){const result=reserve(path,direction,start,end);if(result!==-1)return finish((nativeLaneDistanceAt(samples(path),result,direction)-nativeLaneDistanceAt(samples(path),start,direction))+accumulated);}
  const encoded=p?.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);
  if(!signed(encoded))throw Error('Original destination cached path required');
  const next=encoded>>1,side=encoded&1;
  if(next===-1||(remaining<=0&&(bound===0||bound===1)))return finish(MAX);
  if(!curvePhase){
   const before=nativeLaneDistanceAt(samples(path),start,direction),at=nativeLaneDistanceAt(samples(path),bound===0||bound===1?end:bound,direction);
   accumulated=f(f(at-before)+accumulated);
   if(bound===0||bound===1){path=next;direction=side;start=side;({parameter:end,overflow:remaining}=nativeLaneParameterAt(samples(path),remaining,direction));index++;continue;}
   if(!nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,end,lane))return finish(MAX);
  }
  const controls=p?.buildNodeCurve!==undefined?call(p,'buildNodeCurve',path,direction,next,side,record,actor,0):nativeCarJunctionCurve(state,path,direction,next,side,record,actor,p);
  if(controls!==undefined)actor.curve=controls;actor.curveSamples=nativeLaneCurveSamples(actor.curve);changed=true;curvePhase=false;
  const curveLength=f(actor.curveSamples[9]),tail=f(nativeLaneDistanceAt(samples(path),direction^1,direction)-nativeLaneDistanceAt(samples(path),bound,direction));
  const nextLane=futureLane(index-1);if(!Number.isInteger(nextLane)||nextLane<0||nextLane>3)throw Error('Original destination future lane required');
  const nextBound=state?.laneIntervals?.[next]?.[side===0?'oppositeMinimum':'oppositeMaximum']?.[nextLane];if(!finite(nextBound))throw Error('Original destination opposite lane boundary required');
  const nextStart=f(nextBound),head=f(nativeLaneDistanceAt(samples(next),nextStart,side)-nativeLaneDistanceAt(samples(next),side,side)),ratio=f(curveLength/f(head+tail));
  //Source727E50 retains IEEE division here. A zero projected span can
  //produce infinity even when no candidate ever consumes the ratio.
  const first=reserve(path,direction,bound,direction^1);let distance=null;
  if(first!==-1){
   const at=nativeLaneDistanceAt(samples(path),first,direction),before=nativeLaneDistanceAt(samples(path),bound,direction),retained=(at-before)*ratio;
   if(retained<=remaining)return finish(f(retained)+accumulated);distance=f(retained);
  }else{
   const second=reserve(next,side,side,nextStart);
   if(second!==-1){
    //The source subtracts the registered next-road distance here; retaining
    //that sign is required even when its projected distance is negative.
    const before=f(nativeLaneDistanceAt(samples(next),side,side)+tail),at=nativeLaneDistanceAt(samples(next),second,side),retained=(before-at)*ratio;
    if(retained<=remaining)return finish(f(retained)+accumulated);distance=f(retained);
   }else{
    if(curveLength>remaining)return finish(MAX);accumulated=f(curveLength+accumulated);remaining=f(remaining-curveLength);
   }
  }
  if(distance!==null){if(p?.releaseReservations!==undefined)call(p,'releaseReservations',actor,common);else nativeReleaseCarRouteReservations(actor,common,p);}
  lane=futureLane(index-1);if(!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original destination continued lane required');
  path=next;direction=side;start=nextStart;({parameter:end,overflow:remaining}=nativeLaneParameterAt(samples(path),f(head+remaining),direction));index++;
 }
 throw Error('Original destination traversal exceeds browser bound');
}
