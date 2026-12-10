import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarNodeConnectionKind} from './car-road-clearance.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
import {nativeLaneCurveSamples} from './lane-distance.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,name,...args)=>{if(typeof p?.[name]!=='function')throw Error('Original stopped-turn owner required: '+name);return p[name](...args);};
// Complete00720D90: inspect the twelve STORED route words in order, testing
// each destination node against the actual registered node map(006C79B0).
// This scan does not extend/refill the route cache.
export function nativeCarUpcomingJunction(state,actor,geometry){
 if(!(geometry?.nodes instanceof Map)||!Array.isArray(actor?.rows)||actor.rows.length!==12)throw Error('Original upcoming-junction cache and node owner required');
 for(let i=0;i<12;i++){
  const encoded=actor.rows[i]?.[0];if(!Number.isInteger(encoded)||encoded< -32768||encoded>32767)throw Error('Original stored route word required');
  const path=encoded>>1;if(path===-1)return -1;
  const node=state?.roadGraph?.paths?.[path]?.nodes?.[(encoded&1)^1];if(!signed(node))throw Error('Original upcoming-junction path end required');
  if(geometry.nodes.has(node))return i;
 }
 return -1;
}
// Complete0071DC10. The global ticket sequence and incident-control mutation
// remain actual owners when those branches are reached, never default values.
export function nativeCarMarkJunctionEntry(state,actor,kind,node,path,p){
 if(!word(actor?.flags)||!signed(kind))throw Error('Original junction-entry actor/kind required');
 if(kind===1)actor.flags=(actor.flags|0x40)>>>0;
 else if(kind===3){
  const owner=state.junctionTickets;if(!Number.isInteger(owner?.value)||owner.value<0||owner.value>0xffff)throw Error('Original FE5CDC junction-ticket owner required');
  actor.flags=(actor.flags|0x20)>>>0;actor.field1ce=owner.value;owner.value=(owner.value+1)&0xffff;
 }else if(kind===4)actor.flags=(actor.flags|0x100)>>>0;
 else if(kind===5){actor.flags=(actor.flags|0x80)>>>0;call(p,'requestJunctionSignal',node,path);}
}
//00733AFE..00733CD6, AFTER the one speed integration. The caller only enters
// this source phase for bit0 with integrated currentSpeed<=.5. A stopped bit4
// releases its own stop flag, chooses the actual next junction and prepares
// its cubic using the source cache/lane/route initialization order.
export function nativeCarPrepareStoppedTurn(state,actor,common,record,p){
 if(!word(actor?.flags)||!(actor.flags&1)||!Number.isFinite(actor.currentSpeed)||actor.currentSpeed>.5||!signed(record?.agentId))throw Error('Original integrated stopped-turn state required');
 actor.currentSpeed=0;
 if(!(actor.flags&16))return false;
 actor.flags=(actor.flags&0xffffffef)>>>0;
 if(!Number.isFinite(actor.stopDistance174))throw Error('Original stopped-turn horizon required');
 if(!(f(actor.stopDistance174)<.5))return false;
 const geometry=p?.routeGeometry,index=nativeCarUpcomingJunction(state,actor,geometry);if(index===-1)return false;
 const cache=index=>p.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,p);
 let previous,next;
 if(actor.flags&0x20000){
  next=cache(index+1);previous=cache(index);
  if(next===previous){
   const encoded=cache(index);call(p,'initializeRoute',actor,common,record,encoded>>1,encoded&1,1);
   next=actor.rows[1][0];previous=actor.rows[0][0];
  }else{next=cache(index+1);previous=cache(index);}
 }else{next=cache(index+1);previous=cache(index);}
 if(previous===next)return false;
 const from=previous>>1,fromDirection=previous&1,to=next>>1,toDirection=next&1;
 const lane=p.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,0):nativeCarLaneAtCachedPath(state,actor,record.agentId,0,p);
 const parameter=state.laneIntervals?.[to]?.[toDirection===0?'oppositeMinimum':'oppositeMaximum']?.[lane];if(!Number.isFinite(parameter))throw Error('Original stopped-turn opposite interval required');
 actor.flags=(actor.flags&0xfffdffff)>>>0;actor.field17c=f(parameter);
 if(actor.flags&0x200)actor.flags=(actor.flags|0x100)>>>0;
 else if(!(actor.flags&0x400)){
  const node=state.roadGraph.paths[from]?.nodes?.[fromDirection^1];if(!signed(node))throw Error('Original stopped-turn junction node required');
  const kind=p.junctionKind!==undefined?call(p,'junctionKind',node,from):nativeCarNodeConnectionKind(geometry.nodeConnections,node,from);
  nativeCarMarkJunctionEntry(state,actor,kind,node,from,p);
 }
 actor.curve=p.buildNodeCurve!==undefined?call(p,'buildNodeCurve',from,fromDirection,to,toDirection,record,actor):nativeCarJunctionCurve(state,from,fromDirection,to,toDirection,record,actor,p);
 actor.curveSamples=nativeLaneCurveSamples(actor.curve);return true;
}
