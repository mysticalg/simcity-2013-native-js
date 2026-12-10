import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeVehicleRequiresCurveTransition,nativeVehicleClassifyPath} from './vehicle-route-geometry.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original road-horizon consumer required: '+key);return p[key](...args);};
const predicate=value=>{if(typeof value!=='boolean')throw Error('Original road-horizon predicate required');return value;};
function samples(state,path){const value=state.primary?.[path]?.samples;if(!Array.isArray(value)||value.length!==10)throw Error('Original road-horizon lane sample table required');return value;}
function bound(state,path,direction,lane){const value=state.laneIntervals?.[path]?.[direction===0?'minimum':'maximum']?.[lane];if(!finite(value))throw Error('Original road-horizon lane boundary required');return f(value);}
function endBound(state,path,direction,lane){return bound(state,path,direction^1,lane);}
function cache(state,actor,id,index,p){return p.cachedPath!==undefined?call(p,'cachedPath',actor,id,index):nativeVehicleCachedPathAt(state,actor,id,index,p);}
function lane(actor){const value=actor.laneBytes?.[2];if(!Number.isInteger(value)||value<0||value>255||(value<<24>>24)<0||(value<<24>>24)>3)throw Error('Original road-horizon lane byte required');return value<<24>>24;}
function pathLaneCount(state,path){const value=state.roadStyles?.[state.pathProfiles?.[path]?.styleIndex]?.laneCount;if(!signed(value)||value<0)throw Error('Original cached-path handler lane count required');return value;}
export function nativeAppendSecondaryPath(state,path,direction,encoded){const words=state.secondary?.[path]?.pendingPaths?.[direction];if(!Array.isArray(words)||words.length>=100000||!signed(encoded))throw Error('Original secondary encoded-path vector required');words.push(encoded>>>0);}

// Complete ordinary72b690 occupancy prepass. Its40..200lookahead clamps are
// read-only Float constants at00d05538/00d22dd0. Comparison uses retained x87
// sum BEFORE its simultaneous Float store; do not compare the rounded copy.
export function nativePrepareCarRoadOccupancy(state,record,path,direction,p){
 if(state?.identity30!==0x54abdf8c||!signed(record?.agentId)||!signed(path)||path<0||![0,1].includes(direction)||!finite(record.previousParameter))throw Error('Original ordinary road occupancy state required');if(record.agentId===-1)return;
 const actor=call(p,'getOrCreateActor',record.agentId);if(!word(actor?.flags)||!finite(actor.currentSpeed))throw Error('Original occupancy actor required');let index=0,start=f(record.previousParameter),firstPath=path,firstDirection=direction;
 const append=(path,direction,encoded)=>p.appendSecondaryPath!==undefined?call(p,'appendSecondaryPath',path,direction,encoded):nativeAppendSecondaryPath(state,path,direction,encoded);
 if(actor.flags&0x400){const encoded=cache(state,actor,record.agentId,1,p);if(!finite(actor.field178)||!finite(actor.field17c))throw Error('Original occupancy curve cursor required');index=1;if(f(actor.field178)<f(.8))append(path,direction,encoded);firstPath=encoded>>1;firstDirection=encoded&1;start=f(actor.field17c);}
 let distance=nativeLaneDistanceAt(samples(state,firstPath),start,firstDirection);if(f(actor.currentSpeed)<=0)return;const horizon=Math.max(40,Math.min(200,f(actor.currentSpeed)));distance=f(-distance);
 while(index<11){
  const encoded=cache(state,actor,record.agentId,index,p),next=encoded>>1,side=encoded&1;if(next===-1)return;
  const retained=f(samples(state,next)[9])+distance;distance=f(retained);const limit=endBound(state,next,side,lane(actor));
  if(retained<horizon&&limit!==0&&limit!==1){append(next,side,cache(state,actor,record.agentId,index+1,p));return;}
  if(distance>horizon)return;index++;
 }
}

// Complete 00720a60. Transition byte is row(index+1)+3; classification byte
// +2 is a different field. Both paths and lane tables use the same registry.
export function nativeCarLaneAtCachedPath(state,actor,id,index,p){
 if(!Number.isInteger(index)||index<0||index>100000)throw Error('Original future-lane cache index required');let result=lane(actor);if(index+1>11)return result;
 const transition=actor.rows?.[index+1]?.[2];if(!Number.isInteger(transition)||transition<0||transition>255)throw Error('Original future-lane transition byte required');
 if(transition===1){const current=cache(state,actor,id,index,p)>>1,next=cache(state,actor,id,index+1,p)>>1,from=pathLaneCount(state,current),to=pathLaneCount(state,next);if(to<from){const a=state.pathStates?.[current]?.flags,b=state.pathStates?.[next]?.flags;if(!Number.isInteger(a)||!Number.isInteger(b))throw Error('Original future-lane road flags required');result=(a&8)&&(b&8)?Math.trunc(f(f(f(to)/f(from))*f(result))):Math.min(result,to-1);}else result=from<to?result+1:Math.min(result,to-1);}
 else if(transition===2)result=Math.min(result,pathLaneCount(state,cache(state,actor,id,index+1,p)>>1)-1);
 else if(transition===3){const from=pathLaneCount(state,cache(state,actor,id,index,p)>>1),to=pathLaneCount(state,cache(state,actor,id,index+1,p)>>1);if(to<from&&result<from-to)return 0;result=result-from+to;}
 return Math.min(3,Math.max(0,result));
}

// Complete 0071e2a0. Native returns an x87 product; preserve it until its
// caller compares/stores rather than prematurely rounding the multiplication.
export function nativeCarJunctionSpeed(state,id,node,previous,next,p){
 const common=call(p,'getCommon',id),kind=nativeVehicleClassifyPath(p.routeGeometry,node,previous,next);if(!finite(common?.maxSpeed))throw Error('Original junction-speed common record required');
 const field=[0,7].includes(kind)?'turnSpeed244':[1,6].includes(kind)?'turnSpeed240':[2,5].includes(kind)?'turnSpeed23c':kind===8?'turnSpeed248':null,factor=field===null?1:state[field];if(!finite(factor))throw Error('Original junction-speed factor required');return f(common.maxSpeed)*f(factor);
}

// Complete ordinary-car 0072fbc0. This is the actual producer of +188 stop
// horizon and +18c/+190 speed horizon, called before 00735300. Registered
// junction permission/right-of-way bodies are required at their true branch.
// Drone-specific flag21 is deliberately outside the ordinary car handler.
export function nativePrepareCarRoadHorizons(state,record,path,direction,p){
 if(state?.identity30!==0x54abdf8c||!signed(path)||path<0||![0,1].includes(direction)||!signed(record?.agentId)||record.agentId<0||!finite(record.previousParameter)||!finite(state.distance2a4))throw Error('Original ordinary car road-horizon state required');
 const actor=call(p,'getOrCreateActor',record.agentId);if(!word(actor?.flags)||!['field16c','field164','stopDistance174','currentSpeed'].every(key=>finite(actor[key])))throw Error('Original road-horizon actor required');
 actor.flags=(actor.flags&0xfffffff7)>>>0;actor.field188=actor.field18c=actor.field190=MAX;
 let accumulated=f(-f(actor.field16c)),travel=actor.flags&16?f(f(actor.stopDistance174)+f(actor.field16c)):f(f(actor.field164)-f(state.distance2a4)),start=f(record.previousParameter),end,overflow;
 if(actor.flags&0x20400){
  if(!finite(actor.field178)||!finite(actor.field17c))throw Error('Original entry-curve horizon cursor required');const remaining=f(nativeLaneDistanceAt(actor.curveSamples,1,0)-nativeLaneDistanceAt(actor.curveSamples,actor.field178,0)),available=f(travel-remaining);if(available<0)return;
  const encoded=actor.rows?.[1]?.[0];if(!Number.isInteger(encoded)||encoded<0||encoded>32767)throw Error('Original entry-curve destination path required');path=encoded>>1;direction=encoded&1;start=f(actor.field17c);accumulated=f(remaining+accumulated);travel=available;
 }
 ({parameter:end,overflow}=nativeLaneParameterAt(samples(state,path),f(nativeLaneDistanceAt(samples(state,path),start,direction)+travel),direction));
 let currentLane=lane(actor),index=1;
 for(let visits=0;visits<100000;visits++,index++){
  const encoded=cache(state,actor,record.agentId,index,p),next=encoded>>1;let finished=false;
  if(next===-1){
   actor.flags=(actor.flags|0x1000000)>>>0;const delta=nativeLaneDistanceAt(samples(state,path),endBound(state,path,direction,currentLane),direction)-nativeLaneDistanceAt(samples(state,path),start,direction);actor.field190=0;accumulated=f(delta+accumulated);actor.field18c=accumulated;finished=true;
  }else if(nativeVehicleRequiresCurveTransition(p.routeGeometry,path)){actor.flags=(actor.flags|8)>>>0;accumulated=MAX;finished=true;}
  else{
   const minimum=bound(state,path,0,currentLane),maximum=bound(state,path,1,currentLane),crosses=direction===0?maximum!==1&&start<maximum&&end>maximum:minimum!==0&&minimum<start&&end<minimum;
   if(crosses){
    actor.flags=(actor.flags|8)>>>0;const clear=predicate(call(p,'roadJunctionClear',record,actor,path,direction)),distance=f(nativeLaneDistanceAt(samples(state,path),endBound(state,path,direction,currentLane),direction)-nativeLaneDistanceAt(samples(state,path),start,direction)+accumulated);
    if(!clear){accumulated=distance;finished=true;}
    else{
     const node=state.roadGraph?.paths?.[path]?.nodes?.[direction^1];if(!signed(node))throw Error('Original road-horizon junction node required');
     if(f(actor.currentSpeed)>0){if(p.appendSecondaryPath!==undefined)call(p,'appendSecondaryPath',path,direction,encoded);else nativeAppendSecondaryPath(state,path,direction,encoded);}
     const limit=p.junctionSpeed!==undefined?call(p,'junctionSpeed',record.agentId,node,path,next):nativeCarJunctionSpeed(state,record.agentId,node,path,next,p);if(!Number.isFinite(limit))throw Error('Original retained junction speed required');if(limit<actor.field190){actor.field18c=distance;actor.field190=f(limit);}
     if(!(actor.flags&0x200)){const stop=predicate(call(p,'junctionStopsTraffic',node,path)),kind=stop?0:call(p,'junctionKind',node,path);if(stop||([4,5].includes(kind)&&predicate(call(p,'roadJunctionMustYield',record,actor,path,direction,index-1)))){accumulated=distance;finished=true;}}
    }
   }else if(path===next&&(end===0||end===1)){
    const metadata=state.roadGraph?.paths?.[next]?.nodeRecord,kind=state.roadGraph?.nodeKinds?.[metadata];if(!word(kind)||!Array.isArray(state.excludedKinds)||state.excludedKinds.length!==8)throw Error('Original terminal road kind/mask required');
    if(kind>255||!(state.excludedKinds[kind>>>5]&(1<<(kind&31)))){
     actor.flags=(actor.flags|0x1000000)>>>0;const node=state.roadGraph.paths[path].nodes[direction^1],limit=p.junctionSpeed!==undefined?call(p,'junctionSpeed',record.agentId,node,path,next):nativeCarJunctionSpeed(state,record.agentId,node,path,next,p);if(!Number.isFinite(limit))throw Error('Original terminal junction speed required');if(limit<actor.field190){actor.field18c=f(nativeLaneDistanceAt(samples(state,path),end,direction)-nativeLaneDistanceAt(samples(state,path),start,direction)+accumulated);actor.field190=f(limit);}
    }
   }
   if(!finished){
    if((start===end&&overflow===0)||(end!==0&&end!==1)){accumulated=MAX;finished=true;}
    else{
     accumulated=f(nativeLaneDistanceAt(samples(state,path),end,direction)-nativeLaneDistanceAt(samples(state,path),start,direction)+accumulated);
     const continued=cache(state,actor,record.agentId,index,p);path=continued>>1;direction=continued&1;if(path===-1)finished=true;
     else{currentLane=p.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,index):nativeCarLaneAtCachedPath(state,actor,record.agentId,index,p);start=direction;({parameter:end,overflow}=nativeLaneParameterAt(samples(state,path),overflow,direction));}
    }
   }
  }
  if(finished){actor.field188=f(actor.currentSpeed)===0?MAX:accumulated;return;}
 }
 throw Error('Original road-horizon traversal exceeds browser guard');
}
