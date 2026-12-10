import {nativeCarRoadJunctionClear} from './car-junction-clearance.js';
import {nativeCarNodeConnectionKind,nativeCarCrossRoadBlocker} from './car-road-clearance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarPairedJunctionPath} from './car-junction-waiting.js';
import {nativeVehicleTransitionByte} from './vehicle-route-geometry.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original special-curve stop consumer required: '+key);return p[key](...args);};

// Complete0072F9C0. TRUE requests a stop, including failed real junction
// clearance. Other branches inspect the actual paired path, rear blocker or
// pending encoded paths; an empty invented queue cannot grant right of way.
export function nativeCarSpecialCurveStop(state,record,actor,path,direction,index,p){
 index=index===false?0:index===true?1:index;
 if(!signed(record?.agentId)||record.agentId<0||!actor||!signed(path)||path<0||![0,1].includes(direction)||!signed(index)||index<0)throw Error('Original special-curve stop query required');
 const clear=p?.roadJunctionClear!==undefined?call(p,'roadJunctionClear',record,actor,path,direction):nativeCarRoadJunctionClear(state,record,actor,path,direction,p);
 if(typeof clear!=='boolean')throw Error('Original special-curve junction clearance Boolean required');if(!clear)return true;
 const node=state?.roadGraph?.paths?.[path]?.nodes?.[direction^1];if(!signed(node))throw Error('Original special-curve junction endpoint required');
 const geometry=p?.routeGeometry,kind=p?.junctionKind!==undefined?call(p,'junctionKind',node,path):nativeCarNodeConnectionKind(geometry?.nodeConnections??state.nodeConnections,node,path);
 if(!signed(kind))throw Error('Original special-curve connection kind required');if(kind===3)return false;
 const encoded=p?.cachedPath!==undefined?call(p,'cachedPath',actor,record.agentId,index+1):nativeVehicleCachedPathAt(state,actor,record.agentId,index+1,p);
 if(!signed(encoded))throw Error('Original special-curve cached path required');const next=encoded>>1;
 const paired=which=>p?.pairedJunctionPath!==undefined?call(p,'pairedJunctionPath',node,which):nativeCarPairedJunctionPath(geometry,node,which);
 if(kind===4){
  const opposite=paired(next);if(!signed(opposite))throw Error('Original special-curve paired path required');if(opposite===-1)return false;
  const other=opposite>>1,side=(~opposite)&1,length=state?.primary?.[other]?.samples?.[9];if(!finite(length))throw Error('Original paired path sample length required');
  const lane=p?.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,record.agentId,0):nativeCarLaneAtCachedPath(state,actor,record.agentId,0,p),remaining={value:200};
  const blocker=p?.crossRoadBlocker!==undefined?call(p,'crossRoadBlocker',record.agentId,other,side,lane,Math.fround(length),remaining,false):nativeCarCrossRoadBlocker(state,record.agentId,other,side,lane,Math.fround(length),remaining,false,p);
  if(!signed(blocker))throw Error('Original special-curve rear blocker result required');return blocker!==-1;
 }
 const transition=p?.transitionByte!==undefined?call(p,'transitionByte',node,path,next):nativeVehicleTransitionByte(geometry,node,path,next);
 if(!signed(transition))throw Error('Original special-curve transition byte required');if(transition!==2)return false;
 const opposite=paired(path);if(!signed(opposite))throw Error('Original special-curve paired path required');if(opposite===-1)return false;
 const pending=state?.secondary?.[opposite>>1]?.pendingPaths?.[(~opposite)&1];if(!Array.isArray(pending)||pending.length>100000)throw Error('Original special-curve pending path owner required');
 for(const entry of pending){
  if(!signed(entry))throw Error('Original pending encoded path required');const candidate=entry>>1;
  if(candidate===path)return true;
  if(candidate===next){const style=state?.roadStyles?.[state?.pathProfiles?.[next]?.styleIndex];if(!signed(style?.laneCount))throw Error('Original special-curve registered lane count required');if(style.laneCount===1)return true;}
 }
 return false;
}
