import {nativeCarOutsideLaneInterval} from './car-road-clearance.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
import {nativeCarAcquireJunctionOccupancy} from './car-junction-occupancy.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeLaneCurveSamples,nativeLaneParameterAt} from './lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original moving junction owner required: '+key);return p[key](...args);};
//Complete7345E9..73482B after travel and before expiry/final cursor retention.
//Bits3/9/24 belong here, rather than being discarded by a kinematic mask.
export function nativeCarMovingJunction(state,{actor,record,common,outputs},path,direction,p){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!Number.isInteger(path)||path<0||![0,1].includes(direction)||!finite(outputs?.nextParameter)||!finite(outputs?.overflow)||outputs.overflow<0)throw Error('Original moving junction inputs required');
 if(actor.flags&0x400000)return;
 if(!(actor.flags&0x01000208))return;
 const encoded=actor.rows?.[1]?.[0];if(!Number.isInteger(encoded)||encoded< -32768||encoded>32767)throw Error('Original moving junction next cache word required');
 const next=encoded>>1,side=encoded&1,payload={actor,record,common,outputs};
 const enter=()=>call(p,'enterJunctionCurve',payload,path,direction,outputs.overflow);
 const special=()=>{const value=p?.hasSpecialNodePath!==undefined?call(p,'hasSpecialNodePath',next):p?.routeGeometry?.specialPaths?.has(next);if(typeof value!=='boolean')throw Error('Actual special-node path registry required');return value;};
 const curve=()=>{
  actor.curve=p?.buildNodeCurve!==undefined?call(p,'buildNodeCurve',path,direction,next,side,record,actor):nativeCarJunctionCurve(state,path,direction,next,side,record,actor,p);
  actor.curveSamples=nativeLaneCurveSamples(actor.curve);
  if(p?.acquireOccupancy!==undefined)call(p,'acquireOccupancy',actor);else nativeCarAcquireJunctionOccupancy(state,actor,p.routeGeometry);
 };
 if(actor.flags&0x208){
  if(path===next&&direction===side){actor.flags=(actor.flags&0xfffffdff)>>>0;return;}
  if(outputs.overflow>0&&special()){actor.field17c=side;enter();return;}
  const lane=actor.laneBytes?.[2]<<24>>24;
  if(!nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,outputs.nextParameter,lane))return;
  const nextLane=p?.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,0):nativeCarLaneAtCachedPath(state,actor,record.agentId,0,p);
  const boundary=state.laneIntervals?.[next]?.[side===0?'oppositeMinimum':'oppositeMaximum']?.[nextLane];if(!finite(boundary))throw Error('Original moving junction next lane boundary required');
  actor.field17c=f(boundary);curve();enter();return;
 }
 if(!(actor.flags&0x01000000)||outputs.overflow<=0||path!==next)return;
 actor.flags=(actor.flags&0xfeffffff)>>>0;actor.field17c=side;curve();enter();
 const cursor=nativeLaneParameterAt(actor.curveSamples,outputs.overflow,0);outputs.nextParameter=cursor.parameter;outputs.overflow=cursor.overflow;
}
