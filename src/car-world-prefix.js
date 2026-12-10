import {nativeVehicleCompactQueue} from './vehicle-queue-compaction.js';
import {nativeSortCarRoadQueue} from './car-queue-order.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativePrepareCarQueueRecord} from './car-queue-preparation.js';
import {nativePrepareCarRoadOccupancy,nativePrepareCarRoadHorizons} from './car-road-horizons.js';
import {nativePrepareCarPreferredLaneStorage} from './car-preferred-lanes.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function publicTables(state){
 if(!Array.isArray(state?.primary)||!Array.isArray(state.secondary)||state.primary.length!==state.secondary.length||state.primary.length>16384)throw Error('Original per-path primary and secondary car records required');
 for(const rows of[state.primary,state.secondary])for(const row of rows)if(!Array.isArray(row?.queues)||row.queues.length!==2||row.queues.some(queue=>!Array.isArray(queue)||queue.length>100000||queue.some(value=>!Array.isArray(value)||value.length!==5||!value.every(word))))throw Error('Original public car queue storage required');
}
function sources(unitState){if(!(unitState?.sourceStates instanceof Map))throw Error('Original private source storage required');return [...unitState.sourceStates.values()];}

// Initial 00736080 calls: 0071e920,007235a0,virtual+98(0083eda0),
// 00726a10,00726a90. Secondary BOTH directions sort descending in the
// original; primary/private direction1 instead sorts ascending.
export function nativeCompactAndSortCarQueues(state,unitState){
 publicTables(state);const privateRows=sources(unitState).flatMap(source=>{if(!Array.isArray(source?.pathRows))throw Error('Original private path rows required');return source.pathRows;});
 for(const rows of[state.primary,state.secondary,privateRows])for(const row of rows)for(const queue of row.queues)if(queue.length)nativeVehicleCompactQueue(queue);
 for(const row of state.primary)for(const side of[0,1])if(row.queues[side].length)nativeSortCarRoadQueue(row.queues[side],side);
 for(const row of state.secondary)for(const side of[0,1])if(row.queues[side].length)nativeSortCarRoadQueue(row.queues[side],0);
 for(const row of privateRows)for(const side of[0,1])if(row.queues[side].length)nativeSortCarRoadQueue(row.queues[side],side);
}

// Complete 00735d90 phase order. The known callback interfaces may be
// supplied by the actual derived owner; otherwise the complete source ports
// run. No callback is replaced by an empty service or fabricated bounds.
export function nativePrepareCarRoadPrefix(state,p){
 publicTables(state);if(!p||!Array.isArray(state.pathProfiles)||!Array.isArray(state.roadStyles))throw Error('Original car profile/prepass owners required');
 const call=(key,fallback,...args)=>{if(p[key]!==undefined){if(typeof p[key]!=='function')throw Error('Original car prefix consumer required: '+key);return p[key](...args);}return fallback(...args);};
 for(const row of state.secondary){if(!Array.isArray(row.pendingPaths)||row.pendingPaths.length!==2||row.pendingPaths.some(values=>!Array.isArray(values)||!values.every(word)))throw Error('Original secondary encoded-path vectors required');row.pendingPaths[0].length=row.pendingPaths[1].length=0;}
 for(const rows of[state.secondary,state.primary])for(const[path,row]of rows.entries())for(const side of[0,1]){const queue=row.queues[side],count=queue.length;for(let i=0;i<count;i++){const record=nativeCarQueueRecordView(queue[i]);call('prepareRoadRecord',(...args)=>nativePrepareCarQueueRecord(state,...args,p),record,path,side);call('prepareRoadOccupancy',(...args)=>nativePrepareCarRoadOccupancy(state,...args,p),record,path,side);}}
 for(const[path,row]of state.secondary.entries())for(const side of[0,1]){const queue=row.queues[side],count=queue.length;for(let i=0;i<count;i++){const record=nativeCarQueueRecordView(queue[i]);if(record.agentId!==-1)call('prepareRoadHorizons',(...args)=>nativePrepareCarRoadHorizons(state,...args,p),record,path,side);}}
 for(const[path,row]of state.primary.entries())for(const side of[0,1]){
  const queue=row.queues[side];if(!queue.length)continue;const count=queue.length;
  for(let i=0;i<count;i++){const record=nativeCarQueueRecordView(queue[i]);if(record.agentId!==-1)call('prepareRoadHorizons',(...args)=>nativePrepareCarRoadHorizons(state,...args,p),record,path,side);}
  const lanes=state.roadStyles[state.pathProfiles[path]?.styleIndex]?.laneCount;
  call('preparePreferredLanes',(...args)=>nativePrepareCarPreferredLaneStorage(state,...args,p),queue,path,side,lanes);
 }
}

export function nativePrepareCarWorldPrefix(state,unitState,p){nativeCompactAndSortCarQueues(state,unitState);nativePrepareCarRoadPrefix(state,p);}
