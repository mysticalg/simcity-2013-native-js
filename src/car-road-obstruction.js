import {nativeLaneDistanceAt,nativeLaneParameterAt,nativeLaneCurveSamples} from './lane-distance.js';
import {nativeCarFindRoadBlocker,nativeCarOutsideLaneInterval} from './car-road-clearance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeVehicleRequiresCurveTransition} from './vehicle-route-geometry.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarFindJunctionCurveBlocker} from './car-junction-curve-obstruction.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original obstruction consumer required: '+key);return p[key](...args);};
function table(state,path){const value=state?.primary?.[path];if(!value||!Array.isArray(value.queues)||value.queues.length!==2||!Object.hasOwn(value,'samples'))throw Error('Original obstruction road queues/samples required');return value;}
function nextPath(state,actor,id,index,p){const value=p.cachedPath!==undefined?call(p,'cachedPath',actor,id,index):nativeVehicleCachedPathAt(state,actor,id,index,p);if(!signed(value))throw Error('Original obstruction cached path required');return value;}
function special(p,path){const value=p.requiresCurveTransition!==undefined?call(p,'requiresCurveTransition',path):nativeVehicleRequiresCurveTransition(p.routeGeometry,path);if(typeof value!=='boolean')throw Error('Original obstruction special-path membership required');return value;}

//Ordinary/public-node and entry branches of00730FB0. Temporary node curves
//are genuine722CF0 results over the same route/lane owners. Special registered
//private-path successors retain their separate explicit owner boundary.
export function nativeCarRoadObstruction(state,record,actor,lane,path,direction,output,p={}){
 if(!word(actor?.flags)||!signed(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!signed(path)||path<0||![0,1].includes(direction)||!Number.isInteger(lane)||lane<0||lane>3||!output||!['field164','stopDistance174','field16c'].every(key=>finite(actor[key]))||!finite(state?.distance2a4))throw Error('Original ordinary/entry road obstruction state required');
 let horizon=f(actor.field164),start=f(record.previousParameter),index=1,curvePhase=!!(actor.flags&0x400),changed=false;
 const extended=f(f(f(actor.stopDistance174)+f(state.distance2a4))+f(actor.field16c));if((actor.flags&4)&&extended>horizon)horizon=extended;
 const savedCurve=Array.isArray(actor.curve)?actor.curve.map(point=>[...point]):null;
 const finish=distance=>{
  if(changed&&(actor.flags&0x420400)){
   if(savedCurve===null)throw Error('Original retained temporary/entry curve owner required');
   actor.curve=savedCurve;actor.curveSamples=nativeLaneCurveSamples(savedCurve);
  }
  return f(distance);
 };
 const futureLane=at=>p.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,at):nativeCarLaneAtCachedPath(state,actor,record.agentId,at,p);
 const createCurve=(next,side)=>{
  const controls=call(p,'buildNodeCurve',path,direction,next,side,record,actor,0);
  if(controls!==undefined)actor.curve=controls;
  actor.curveSamples=nativeLaneCurveSamples(actor.curve);changed=true;
 };
 const transition=(next,side,whichLane)=>{
  const value=state.laneTransitionParameters?.[next]?.[side]?.[whichLane];if(!finite(value))throw Error('Original next-road opposite lane interval required');return f(value);
 };
 let end,overflow;
 if(curvePhase){
  if(!finite(actor.field178))throw Error('Original temporary curve cursor required');start=f(actor.field178);
  const step=nativeLaneParameterAt(actor.curveSamples,f(nativeLaneDistanceAt(actor.curveSamples,start,0)+horizon),0);end=step.parameter;overflow=step.overflow;
 }else if(actor.flags&0x20000){
  if(!finite(actor.field178)||!finite(actor.field17c))throw Error('Original entry obstruction curve cursor required');
  const own=nativeLaneParameterAt(actor.curveSamples,f(nativeLaneDistanceAt(actor.curveSamples,actor.field178,0)+horizon),0);
  start=f(actor.field17c);
  if(own.overflow<=0){end=start;overflow=0;}
  else{
   const encoded=nextPath(state,actor,record.agentId,1,p);if(encoded<0)throw Error('Original entry obstruction requires a real incoming path');path=encoded>>1;direction=encoded&1;index=2;
   const step=nativeLaneParameterAt(table(state,path).samples,f(nativeLaneDistanceAt(table(state,path).samples,start,direction)+own.overflow),direction);end=step.parameter;overflow=step.overflow;
  }
 }else{const step=nativeLaneParameterAt(table(state,path).samples,f(nativeLaneDistanceAt(table(state,path).samples,start,direction)+horizon),direction);end=step.parameter;overflow=step.overflow;}
 let accumulated=f(-f(f(state.distance2a4)+f(actor.field16c))),visits=0;
 while(true){
  if(++visits>100000)throw Error('Original road obstruction exceeds browser bound');
  const road=table(state,path);let blocker;
  if(curvePhase){
   const nextLane=futureLane(index-1),encoded=nextPath(state,actor,record.agentId,index,p);
   blocker=nativeCarFindJunctionCurveBlocker(state,record.agentId,lane,nextLane,path,direction,encoded,start,end,p);
  }else blocker=nativeCarFindRoadBlocker(road.queues[direction],road.samples,record.agentId,lane,direction,start,end,p);
  output.value=blocker?.agentId??-1;
  if(blocker!==null){const samples=curvePhase?actor.curveSamples:road.samples,side=curvePhase?0:direction;
   return finish(f((nativeLaneDistanceAt(samples,blocker.parameter,side)-nativeLaneDistanceAt(samples,start,side))+(blocker.extent+accumulated)));}
  const encoded=nextPath(state,actor,record.agentId,index,p),next=encoded>>1,side=encoded&1;if(next===-1)return finish(MAX);
  const boundary=state.laneIntervals?.[path]?.[direction===0?'maximum':'minimum']?.[lane];if(!finite(boundary))throw Error('Original obstruction lane boundary required');
  const isSpecial=special(p,next);
  if(!isSpecial&&overflow!==0&&(end===0||end===1)){
   if(curvePhase){
    accumulated=f((nativeLaneDistanceAt(actor.curveSamples,end,0)-nativeLaneDistanceAt(actor.curveSamples,start,0))+accumulated);
    curvePhase=false;lane=futureLane(index-1);start=transition(next,side,lane);
    overflow=f(nativeLaneDistanceAt(table(state,next).samples,start,side)+overflow);
   }else{
    const at=boundary===0||boundary===1?end:f(boundary);accumulated=f((nativeLaneDistanceAt(road.samples,at,direction)-nativeLaneDistanceAt(road.samples,start,direction))+accumulated);
    if(f(boundary)!==(direction^1)){
     start=0;overflow=f((nativeLaneDistanceAt(road.samples,1,0)-nativeLaneDistanceAt(road.samples,boundary,direction))+overflow);
     createCurve(next,side);curvePhase=true;const step=nativeLaneParameterAt(actor.curveSamples,overflow,0);end=step.parameter;overflow=step.overflow;continue;
    }
    start=side;
   }
   path=next;direction=side;const step=nativeLaneParameterAt(table(state,path).samples,overflow,direction);end=step.parameter;overflow=step.overflow;index++;continue;
  }
  if(curvePhase)return finish(MAX);
  const nextSpecial=special(p,next);
  if(!nextSpecial||overflow===0){
   if(!nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,end,lane))return finish(MAX);
   accumulated=f((nativeLaneDistanceAt(road.samples,boundary,direction)-nativeLaneDistanceAt(road.samples,start,direction))+accumulated);
   overflow=f((nativeLaneDistanceAt(road.samples,end,direction)-nativeLaneDistanceAt(road.samples,boundary,direction))+overflow);
   start=0;lane=futureLane(index);
   const repeated=nextPath(state,actor,record.agentId,index,p);createCurve(repeated>>1,repeated&1);curvePhase=true;
   const step=nativeLaneParameterAt(actor.curveSamples,overflow,0);end=step.parameter;overflow=step.overflow;continue;
  }
  throw Error('Original special/private-unit obstruction owner required');
 }
}
