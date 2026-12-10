import {nativeLaneDistanceAt} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarNodeConnectionKind} from './car-road-clearance.js';
import {nativeGraphConnectedPaths} from './graph-path-ring.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original junction-clearance consumer required: '+key);return p[key](...args);};
function queue(value){const rows=Array.isArray(value)?value:value?.records;if(!Array.isArray(rows)||rows.length>100000)throw Error('Original junction lane queue required');return rows;}
function view(row){return Array.isArray(row)?nativeCarQueueRecordView(row):row;}
function cached(state,actor,id,index,p){const value=p?.cachedPath!==undefined?call(p,'cachedPath',actor,id,index):nativeVehicleCachedPathAt(state,actor,id,index,p);if(!signed(value))throw Error('Original junction cached path required');return value;}
function lane(state,actor,id,index,p){const value=p?.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',actor,id,index):nativeCarLaneAtCachedPath(state,actor,id,index,p);if(!signed(value))throw Error('Original junction future lane required');return value;}
function otherActor(p,id){const value=p?.getOrCreateActor!==undefined?call(p,'getOrCreateActor',id):call(p,'getActor',id);if(!value)throw Error('Original junction registered actor required');return value;}
function endpoint(state,path,direction){const node=state?.roadGraph?.paths?.[path]?.nodes?.[direction];if(!signed(node))throw Error('Original junction path endpoint required');return node;}
function connection(state,node,path,p){const kind=p?.connectionKind!==undefined?call(p,'connectionKind',node,path):nativeCarNodeConnectionKind(p?.routeGeometry?.nodeConnections??state.nodeConnections,node,path);if(!signed(kind))throw Error('Original junction connection kind required');return kind;}
function bounds(state,path,field,lane){const value=state?.laneIntervals?.[path]?.[field]?.[lane];if(!finite(value))throw Error('Original junction directional lane boundary required');return f(value);}
function extents(actor){if(!finite(actor?.field16c)||!finite(actor.field170))throw Error('Original junction actor front/rear extents required');}
function pathWord(actor,index){const value=actor?.rows?.[index]?.[0];if(!Number.isInteger(value)||value< -32768||value>32767)throw Error('Original junction actor cached path word required');return value>>1;}

//Complete0072BD10. It checks actual crossing reservations and the real
//downstream lane storage before admitting this car into the junction. The
//5-unit margin and10-unit stopped-car threshold are pinned read-only Floats
//00D26AD0/00D29DA0. No downstream capacity or right-of-way result is invented.
export function nativeCarRoadJunctionClear(state,record,actor,path,direction,p){
 if(!signed(record?.agentId)||record.agentId<0||!word(actor?.flags)||!Array.isArray(actor.reservations)||!signed(path)||path<0||![0,1].includes(direction))throw Error('Original junction-clearance actor/path required');
 if(actor.reservations.length){const encoded=actor.reservations[0]?.encodedPath;if(!signed(encoded))throw Error('Original junction reservation path required');if((encoded>>1)===path&&(encoded&1)===direction)return true;}
 const encodedPath=path*2|direction;let matched=false,index=-1,current,side;
 for(let visits=0;visits<100000;visits++){
  index++;
  if(!matched&&cached(state,actor,record.agentId,index,p)===encodedPath){
   if(actor.flags&0x20000){const next=cached(state,actor,record.agentId,index+1,p);if(next===encodedPath)index++;}
   matched=true;
  }
  if(matched){
   const encoded=cached(state,actor,record.agentId,index,p);current=encoded>>1;side=encoded&1;
   const node=endpoint(state,current,side^1),known=p?.hasNodeRecord!==undefined?call(p,'hasNodeRecord',node):p?.routeGeometry?.nodes?.has(node);
   if(typeof known!=='boolean')throw Error('Original junction node-manager owner required');if(known)break;
  }
  if(index>=12)return true;
  if(visits===99999)throw Error('Original junction scan exceeds browser bound');
 }
 const from=current,node=endpoint(state,from,side^1);index++;
 let encoded=cached(state,actor,record.agentId,index,p);path=encoded>>1;direction=encoded&1;let nextLane=lane(state,actor,record.agentId,0,p),occupied=false;
 if(!finite(actor.field16c)||!finite(state.distance2a4))throw Error('Original junction clearance dimensions required');
 let required=f(f(actor.field16c)+5);
 if(connection(state,node,from,p)!==2){
  const incident=nativeGraphConnectedPaths(state.roadGraph,node,4);
  for(const entry of incident.encoded.slice(0,Math.min(4,incident.count))){
   for(const raw of queue(state.secondary?.[entry>>1]?.queues?.[(~entry)&1])){
    const other=view(raw),id=other?.agentId;if(!signed(id))throw Error('Original junction secondary record ID required');if(id<0)continue;
    const candidate=otherActor(p,id);if(lane(state,candidate,id,0,p)!==nextLane)continue;
    if(pathWord(candidate,0)===from){if(pathWord(candidate,1)===path){extents(candidate);required=f(f(f(f(candidate.field16c)-f(candidate.field170))+f(state.distance2a4))+required);occupied=true;}}
    else if(pathWord(candidate,1)===path)return false;
   }
  }
 }
 let available=0;
 for(let visits=0;visits<100000;visits++){
  const samples=state.primary?.[path]?.samples,length=samples?.[9];if(!finite(length))throw Error('Original junction ten-sample lane length required');
  const nextNode=endpoint(state,path,direction^1);let usable=f(length),start=0,end=1;
  if(connection(state,nextNode,path,p)!==2){
   start=bounds(state,path,direction===0?'oppositeMinimum':'minimum',nextLane);end=bounds(state,path,direction===0?'maximum':'oppositeMaximum',nextLane);
   if(start!==0)usable=f(usable-nativeLaneDistanceAt(samples,start,0));if(end!==1)usable=f(usable-nativeLaneDistanceAt(samples,end,1));
  }
  available=f(usable+available);let used=0,stopped=false;
  const records=queue(state.primary?.[path]?.queues?.[direction]);
  for(let cursor=records.length-1;cursor>=0;cursor--){
   const row=view(records[cursor]),id=row?.agentId;if(!signed(id))throw Error('Original junction downstream record ID required');if(id<0)continue;
   const candidate=otherActor(p,id),lanes=candidate.laneBytes;if(!Array.isArray(lanes)||lanes.length!==3||!lanes.every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Original junction downstream lane bytes required');
   if((lanes[2]<<24>>24)!==nextLane&&(lanes[0]<<24>>24)!==nextLane)continue;
   occupied=true;extents(candidate);if(!word(candidate.flags)||!finite(candidate.currentSpeed))throw Error('Original junction downstream motion required');
   if(f(candidate.currentSpeed)<=10&&(candidate.flags&1)){
    if(!finite(row.previousParameter))throw Error('Original junction stopped-road parameter required');stopped=true;
    const target=direction===0&&end!==1?nativeLaneDistanceAt(samples,end,0):direction===1&&start!==0?nativeLaneDistanceAt(samples,start,1):f(length);
    used=f(f((target-nativeLaneDistanceAt(samples,row.previousParameter,direction))+used)-f(candidate.field170));break;
   }
   used=f(f(f(f(candidate.field16c)-f(candidate.field170))+f(state.distance2a4))+used);
  }
  available=f(available-used);
  if(stopped)return required<available;if(required<available)return true;
  const incident=nativeGraphConnectedPaths(state.roadGraph,nextNode,4),finished=incident.count===1||incident.count>2,result=!occupied;
  index++;encoded=cached(state,actor,record.agentId,index,p);path=encoded>>1;direction=encoded&1;nextLane=lane(state,actor,record.agentId,index,p);
  if(finished)return result;
 }
 throw Error('Original junction downstream traversal exceeds browser bound');
}
