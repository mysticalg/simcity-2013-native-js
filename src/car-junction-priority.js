import {nativeGraphConnectedPaths} from './graph-path-ring.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original junction priority owner required: '+key);return p[key](...args);};
const row=r=>Array.isArray(r)?nativeCarQueueRecordView(r):r;
function queue(q){const records=Array.isArray(q)?q:q?.records;if(!Array.isArray(records)||records.length>100000)throw Error('Original junction priority queue required');return records;}
function paths(actor){const rows=actor?.rows;if(!Array.isArray(rows)||!integer(rows[0]?.[0],-32768,32767)||!integer(rows[1]?.[0],-32768,32767))throw Error('Original junction priority cached path words required');return[rows[0][0],rows[1][0]];}
function endpoint(state,path,direction){const node=state?.roadGraph?.paths?.[path]?.nodes?.[direction];if(!integer(node,0,0x7fffffff))throw Error('Original junction priority path endpoint required');return node;}
//Complete0071F6E0. True means the two actual route movements may coexist.
//The final eight bytes are source-created crossing masks, never inferred
//from queue emptiness or replaced by an unconditional right-of-way result.
export function nativeCarJunctionMovementsCompatible(state,other,from,to,otherLane,currentLane){
 if(![from,to,otherLane,currentLane].every(n=>integer(n,-0x80000000,0x7fffffff)))throw Error('Original crossing route/lane indices required');
 const [old,next]=paths(other),oldPath=old>>1,nextPath=next>>1;
 if(oldPath===from&&nextPath===to&&otherLane!==currentLane)return true;
 if(oldPath!==to)return false;
 const end=(old&1)^1,incident=nativeGraphConnectedPaths(state.roadGraph,endpoint(state,oldPath,end),4),entries=incident.encoded.slice(0,Math.min(4,incident.count));
 const outgoing=entries.findIndex(word=>(word>>1)===nextPath);if(outgoing<0)return true;
 const mask=state.laneIntervals?.[oldPath]?.crossingMasks?.[end]?.[outgoing];if(!integer(mask,0,255))throw Error('Original junction crossing mask byte required');
 const incoming=entries.findIndex(word=>(word>>1)===from);return incoming<0||(mask&(1<<incoming))===0;
}
//Complete0072C3A0. The caller must invert this clear result when exposing a
//"must yield" provider. Ticket comparisons are UInt16 and lane-visit flags
//reset separately for every incoming public queue in original vector order.
export function nativeCarJunctionCanProceed(state,record,actor,path,direction,p){
 if(!integer(record?.agentId,0,0x7fffffff)||!integer(path,0,0x3fffffff)||![0,1].includes(direction)||!integer(actor?.field1ce,0,65535))throw Error('Original junction priority actor/ticket required');
 const to=paths(actor)[1]>>1,incident=nativeGraphConnectedPaths(state.roadGraph,endpoint(state,path,direction^1),4),entries=incident.encoded.slice(0,Math.min(4,incident.count));
 const lane=(a,id)=>p?.laneAtCachedPath!==undefined?call(p,'laneAtCachedPath',a,id,0):nativeCarLaneAtCachedPath(state,a,id,0,p),currentLane=lane(actor,record.agentId);
 const get=id=>{const a=p?.getOrCreateActor!==undefined?call(p,'getOrCreateActor',id):call(p,'getActor',id);if(!a)throw Error('Original registered junction actor required');return a;};
 for(const entry of entries){
  const from=entry>>1,side=(~entry)&1,visited=[false,false,false,false];
  for(const raw of queue(state.primary?.[from]?.queues?.[side])){
   const id=row(raw).agentId;if(id===-1)continue;const other=get(id),lanes=other.laneBytes;
   if(!integer(other.flags,0,0xffffffff)||!Array.isArray(lanes)||lanes.length!==3||!lanes.every(n=>integer(n,0,255)))throw Error('Original junction priority lane bytes and flags required');
   if(!(other.flags&0x220)||lanes[0]>=4||lanes[2]>=4)continue;
   const otherLane=lane(other,id),a=lanes[0],b=lanes[2];
   if(id===record.agentId)visited[a]=visited[b]=true;
   if(visited[a]||visited[b])continue;visited[a]=visited[b]=true;
   if(other.flags&0x200){if(!nativeCarJunctionMovementsCompatible(state,other,path,to,otherLane,currentLane))return false;}
   else if(other.flags&0x20){if(!integer(other.field1ce,0,65535))throw Error('Original competing UInt16 ticket required');if(other.field1ce<actor.field1ce)return false;}
  }
  for(const raw of queue(state.secondary?.[from]?.queues?.[side])){
   const id=row(raw).agentId;if(id===-1)continue;const other=get(id),otherLane=lane(other,id);
   if(!nativeCarJunctionMovementsCompatible(state,other,path,to,otherLane,currentLane))return false;
  }
 }
 return true;
}
