import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {nativeRemoveRouteTarget} from './route-target-registration.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
//Whole007261F0: remove only the first matching reservation; the native
//counter's absence still refunds the actor and refreshes its route path.
export function nativeRemoveCarTargetReservation(actor,common,key,p){
 if(!word(key)||!Array.isArray(actor?.reservations)||!signed(actor.resourceBudget)||!signed(common?.sinkIndex))throw Error('Original car target reservation state required');
 const context=p.contextForSink(common.sinkIndex,true),index=actor.reservations.findIndex(row=>row.key===key);if(index<0)return false;
 const row=actor.reservations[index],counter=p.reservationCounter(row.key,row.encodedPath);if(!signed(row.amount)||!signed(row.encodedPath))throw Error('Original target reservation row required');if(counter!==null){if(!signed(counter?.amount))throw Error('Original target reservation counter required');counter.amount=Math.max(0,(counter.amount-row.amount)|0);}actor.resourceBudget=(actor.resourceBudget+row.amount)|0;p.notifyRouteChange(context,row.encodedPath>>1);actor.reservations.splice(index,1);return true;
}
//729A30 scans actual private rows, then all public and secondary rows.
//It refunds reservations while retaining the actors/queues for replanning.
export function nativeRemoveCarSinkReservations(world,key){
 if(!signed(key)||key<0||!(world?.unitPathState?.sourceStates instanceof Map)||!Array.isArray(world.roadWorld?.primary)||!Array.isArray(world.roadWorld.secondary))throw Error('Original private/public car queues required for target removal');
 const p=world.preparation,actor=id=>{const value=p.getActor(id);if(!value)throw Error('Original queued car actor required');return value;};
 for(const source of world.unitPathState.sourceStates.values())for(const path of source.pathRows){for(const direction of[0,1]){const rows=path.queues[direction],count=rows.length;for(let i=0;i<count;i++){const id=nativeCarQueueRecordView(rows[i]).agentId;if(id>=0&&world.pool.transactions.has(id))nativeReleaseCarRouteReservations(actor(id),p.getCommon(id),p);}}}
 for(const pool of[world.roadWorld.primary,world.roadWorld.secondary])for(const path of pool){if(!path.queues.some(rows=>rows.length))continue;for(const direction of[0,1]){const rows=path.queues[direction],count=rows.length;for(let i=0;i<count;i++){const id=nativeCarQueueRecordView(rows[i]).agentId;if(id>=0){const value=actor(id);if(nativeRemoveCarTargetReservation(value,p.getCommon(id),key,p))value.flags=(value.flags&0xffbfffff)>>>0;}}}}
}
//83C0C0→726B50, after the source queue scan. Point storage remains owned
//until native path-count refresh/subtraction has consumed each old record.
export function nativeUnregisterCarSink(registration,world,key,roadRuntime){
 const {core,owners,targetPoints}=registration;if(!signed(key)||key<0)return false;if(key>=core.targetPool.size)return false;
 nativeRemoveCarSinkReservations(world,key);const points=targetPoints.get(key);if(points===undefined)return true;
 const target=core.targetRecords[key],context=owners.contextForSink(target.sinkIndex,true),count=points.length;
 if(context!==null){for(let i=0;i<count;i++){const point=points[i],path=point.path,side=point.directionByte<<24>>24;if(path>=0&&path<(context.directional[side]?.length??0)){
   const amount=count>1?(Math.trunc(target.capacity/count)+(target.capacity%count>i?1:0))|0:target.capacity;
   if(typeof roadRuntime?.refreshContextPath!=='function')throw Error('Original target removal per-path refresh owner required');roadRuntime.refreshContextPath(context,path);nativeRemoveRouteTarget(context,path,side,key,(amount-point.amount)|0,{refreshPath:path=>owners.notifyRouteChange(context,path)});
  }point.path=-1;}points.length=0;}
 targetPoints.delete(key);return true;
}
