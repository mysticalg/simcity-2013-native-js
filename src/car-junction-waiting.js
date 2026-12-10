import {nativeCarUpcomingJunction,nativeCarMarkJunctionEntry} from './car-stopped-turn.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarNodeConnectionKind,nativeCarOutsideLaneInterval,nativeCarCrossRoadBlocker} from './car-road-clearance.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
import {nativeCarAcquireJunctionOccupancy} from './car-junction-occupancy.js';
import {nativeLaneCurveSamples} from './lane-distance.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeVehicleTransitionByte} from './vehicle-route-geometry.js';
import {nativeRoadNodeOppositePaths} from './vehicle-node-path-predicate.js';
const f=Math.fround,call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original junction waiting consumer required: '+key);return p[key](...args);};
export function nativeCarOppositeJunctionKind(manager,node,path){
 const record=manager.nodes.get(node);if(record===undefined)return 3;
 const pair=record.throughPairs[0].includes(path)?record.throughPairs[1]:record.throughPairs[1].includes(path)?record.throughPairs[0]:null;
 if(pair!==null)for(let i=0;i<record.records.length;i++)if(pair.includes(record.records[i].encoded>>1))return record.connectionKinds[i];
 return 3;
}
export function nativeCarPairedJunctionPath(manager,node,path){
 const record=manager.nodes.get(node);if(record===undefined)return -1;
 for(const pair of record.throughPairs){
  const other=pair[0]===path?pair[1]:pair[1]===path?pair[0]:null;if(other===null)continue;
  for(const row of record.records)if((row.encoded>>1)===other)return row.encoded;
 }
 return -1;
}
function begin(state,payload,path,direction,p){
 const {actor,outputs}=payload,lane=actor.laneBytes?.[2]<<24>>24;
 if(!nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,outputs.nextParameter,lane)){actor.flags=(actor.flags|0x200)>>>0;return;}
 nativeCarAcquireJunctionOccupancy(state,actor,p.routeGeometry);
 call(p,'enterJunctionCurve',payload,path,direction,0);
}
function turnCurve(state,payload,previous,next,p){
 const {actor,record}=payload,from=previous>>1,to=next>>1,side=previous&1,nextSide=next&1;
 actor.curve=p.buildNodeCurve!==undefined?call(p,'buildNodeCurve',from,side,to,nextSide,record,actor):nativeCarJunctionCurve(state,from,side,to,nextSide,record,actor,p);
 actor.curveSamples=nativeLaneCurveSamples(actor.curve);
}
//Complete006C6C80: when both opposing queues are genuinely empty, request
//the red phase and shorten the opposite green only after one elapsed unit.
export function nativeCarRequestEmptySignalPhase(manager,node,path){
 const record=manager.nodes.get(node);if(record===undefined)return;
 if(!Array.isArray(record.signalPhases)||record.signalPhases.length!==2)throw Error('Original empty-junction signal phase owner required');
 for(let i=0;i<2;i++){
  const phase=record.signalPhases[i];if(!phase.paths.includes(path))continue;if(phase.phase!==0)return;
  const opposite=record.signalPhases[i^1];if(!Array.isArray(phase.flags)||!Array.isArray(opposite.flags))throw Error('Original signal request bytes required');
  if(opposite.flags[3]||opposite.phase!==2)return;phase.flags[0]=1;
  if(!Number.isFinite(opposite.duration)||!Number.isFinite(opposite.elapsed))throw Error('Original empty-junction signal timers required');
  if(f(f(opposite.duration)-f(opposite.elapsed))>1)opposite.elapsed=0;return;
 }
}
//0073414A..00734516, complete ordinary signal-kind5 waiting. Crossing
//actors and pending paths are scanned in source order. The transition3
//loop intentionally retains its source continuation after an entry attempt.
export function nativeCarWaitSignalJunction(state,payload,path,direction,p){
 const {actor,record,outputs}=payload,geometry=p.routeGeometry;outputs.nextParameter=f(record.previousParameter);
 const index=nativeCarUpcomingJunction(state,actor,geometry);if(index===-1){actor.flags=(actor.flags&0xffffff7f)>>>0;return;}
 const cache=index=>p.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);
 const next=cache(index+1),previous=cache(index),from=previous>>1,side=previous&1,to=next>>1,node=state.roadGraph.paths[from]?.nodes?.[side^1];
 const kind=p.junctionKind!==undefined?call(p,'junctionKind',node,from):nativeCarNodeConnectionKind(geometry.nodeConnections,node,from);
 if(kind!==5){actor.flags=(actor.flags&0xfffffd7f)>>>0;nativeCarMarkJunctionEntry(state,actor,kind,node,from,p);turnCurve(state,payload,previous,next,p);return;}
 call(p,'requestJunctionSignal',node,from);
 const opposite=()=>p.oppositePaths!==undefined?call(p,'oppositePaths',node,from):nativeRoadNodeOppositePaths(geometry,node,from);
 const transition=p.transitionByte!==undefined?call(p,'transitionByte',node,from,to):nativeVehicleTransitionByte(geometry,node,from,to);
 if(transition===3){
  let blocked=false;
  for(const encoded of opposite()){
   const other=encoded>>1;if(other===-1)continue;const inward=(~encoded)&1,row=state.secondary?.[other];if(!Array.isArray(row?.queues?.[inward])||!Array.isArray(row.pendingPaths?.[inward]))throw Error('Original opposing signal crossing storage required');
   for(const words of row.queues[inward]){
    const id=words[4]|0;if(id<0)continue;const otherActor=p.getOrCreateActor!==undefined?call(p,'getOrCreateActor',id):call(p,'getActor',id);
    if(otherActor.field1ca===next){blocked=true;break;}
   }
   if(!blocked){
    for(const pending of row.pendingPaths[inward])if((pending|0)===next){blocked=true;break;}
    if(!blocked){actor.flags=(actor.flags&0xffffff7f)>>>0;begin(state,payload,path,direction,p);}
   }
  }
 }
 if(!(actor.flags&0x80))return;
 const stopped=call(p,'junctionStopsTraffic',node,from);if(typeof stopped!=='boolean')throw Error('Original signal stopping Boolean required');
 if(!stopped){actor.flags=(actor.flags&0xffffff7f)>>>0;begin(state,payload,path,direction,p);return;}
 for(const encoded of opposite()){
  const other=encoded>>1;if(other===-1)continue;const inward=(~encoded)&1,primary=state.primary?.[other]?.queues?.[inward],secondary=state.secondary?.[other];
  if(!Array.isArray(primary)||!Array.isArray(secondary?.queues?.[inward])||!Array.isArray(secondary.pendingPaths?.[inward]))throw Error('Original opposing traffic storage required');
  if(primary.length||secondary.queues[inward].length||secondary.pendingPaths[inward].length)return;
 }
 if(p.requestEmptySignalPhase!==undefined)call(p,'requestEmptySignalPhase',node,from);else nativeCarRequestEmptySignalPhase(geometry,node,from);
}
//00733D97..00734038, the actual kind3 ticketed stop. All permission/priority
//and opposing-lane checks consume the shared queues; no clear answer is made
//from queue length or a decorative traffic policy.
export function nativeCarWaitTicketedJunction(state,payload,path,direction,p){
 const {actor,record,outputs}=payload,geometry=p.routeGeometry,index=nativeCarUpcomingJunction(state,actor,geometry);
 if(index===-1){actor.flags=(actor.flags&0xffffffdf)>>>0;return;}
 const cache=index=>p.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);
 const next=cache(index+1),previous=cache(index),from=previous>>1,side=previous&1,to=next>>1,node=state.roadGraph.paths[from]?.nodes?.[side^1];
 const kind=p.junctionKind!==undefined?call(p,'junctionKind',node,from):nativeCarNodeConnectionKind(geometry.nodeConnections,node,from);
 if(kind!==3){actor.flags=(actor.flags&0xfffffddf)>>>0;nativeCarMarkJunctionEntry(state,actor,kind,node,from,p);turnCurve(state,payload,previous,next,p);return;}
 const opposite=p.oppositeJunctionKind!==undefined?call(p,'oppositeJunctionKind',node,from):nativeCarOppositeJunctionKind(geometry,node,from);
 const wait=()=>{outputs.nextParameter=f(record.previousParameter);};
 const reticket=()=>{const owner=state.junctionTickets;if(!Number.isInteger(owner?.value)||owner.value<0||owner.value>65535)throw Error('Original waiting junction-ticket owner required');actor.field1ce=owner.value;owner.value=(owner.value+1)&65535;wait();};
 if(actor.field1c0!==-1){reticket();return;}
 const clear=call(p,'roadJunctionClear',record,actor,from,side);if(typeof clear!=='boolean')throw Error('Original ticketed-junction clearance Boolean required');
 if(opposite===3){
  if(!clear){reticket();return;}
  const allowed=call(p,'junctionCanProceed',record,actor,from,side);if(typeof allowed!=='boolean')throw Error('Original junction priority Boolean required');if(!allowed){wait();return;}
 }else{
  if(!clear){wait();return;}
  const paired=p.pairedJunctionPath!==undefined?call(p,'pairedJunctionPath',node,to):nativeCarPairedJunctionPath(geometry,node,to);
  if(paired!==-1){
   const other=paired>>1,otherDirection=(~paired)&1,length=state.primary?.[other]?.samples?.[9];if(!Number.isFinite(length))throw Error('Original opposite path sampled length required');
   const lane=p.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,0):nativeCarLaneAtCachedPath(state,actor,record.agentId,0,p),remaining={value:200};
   const blocker=p.crossRoadBlocker!==undefined?call(p,'crossRoadBlocker',record.agentId,other,otherDirection,lane,length,remaining,true):nativeCarCrossRoadBlocker(state,record.agentId,other,otherDirection,lane,length,remaining,true,p);
   if(blocker!==-1){wait();return;}
  }
 }
 wait();actor.flags=(actor.flags&0xffffffdf)>>>0;begin(state,payload,path,direction,p);
}
//00734038..0073413F, the source kind1 incident waiting state. Outputs begin
//with the actual733D4D local values (nextParameter=0,overflow=0); bit6 stores
//the current road cursor in nextParameter before its source branches.
//The source-order final record owner consumes those retained locals.
export function nativeCarWaitAtJunction(state,{record,actor,common,outputs},path,direction,p){
 if(!Number.isInteger(actor?.flags)||!(actor.flags&0x40)||actor.flags&0x20||!Number.isFinite(record?.previousParameter)||![0,1].includes(direction)||!outputs)throw Error('Original bit6 junction waiting state required');
 outputs.nextParameter=f(record.previousParameter);
 const geometry=p.routeGeometry,index=nativeCarUpcomingJunction(state,actor,geometry);
 if(index===-1){actor.flags=(actor.flags&0xffffffbf)>>>0;return;}
 const cache=index=>p.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);
 const next=cache(index+1),previous=cache(index),from=previous>>1,fromDirection=previous&1,to=next>>1,toDirection=next&1,node=state.roadGraph.paths[from]?.nodes?.[fromDirection^1];
 if(!Number.isInteger(node))throw Error('Original waiting junction endpoint required');
 const kind=p.junctionKind!==undefined?call(p,'junctionKind',node,from):nativeCarNodeConnectionKind(geometry.nodeConnections,node,from);
 if(kind!==1){
  actor.flags=(actor.flags&0xfffffdbf)>>>0;nativeCarMarkJunctionEntry(state,actor,kind,node,from,p);
  actor.curve=p.buildNodeCurve!==undefined?call(p,'buildNodeCurve',from,fromDirection,to,toDirection,record,actor):nativeCarJunctionCurve(state,from,fromDirection,to,toDirection,record,actor,p);
  actor.curveSamples=nativeLaneCurveSamples(actor.curve);return;
 }
 const stopped=call(p,'junctionStopsTraffic',node,from);if(typeof stopped!=='boolean')throw Error('Original junction stopping Boolean required');if(stopped)return;
 actor.flags=(actor.flags&0xffffffbf)>>>0;
 begin(state,{record,actor,common,outputs},path,direction,p);
}
