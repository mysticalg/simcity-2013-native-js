import {emptyNativeZoningMetaLot,appendNativeZoningMetaLot,mergeNativeZoningMetaLots} from './zoning-meta-lot.js';
import {NativeZoningGenerationPool} from './zoning-pools.js';
// Original manager phases 00842920 / 00842bc0 / 00842f20 and finalizer
// 00841e80. Road order, overlap vectors and entity records are supplied by
// their owning systems. This does not clear a manager or build preview caches.
const f=Math.fround,uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const indexOf=id=>parseInt(id.slice(8),16);
const handle=id=>id===null||(typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&indexOf(id)<=0x7fffffff);
function store(s){
  if(!s||![s.groupPool,s.frontagePool,s.parcelPool].every(p=>p instanceof NativeZoningGenerationPool)||![s.groups,s.frontages,s.parcelsByIndex,s.worldEntities,s.processorSlots].every(m=>m instanceof Map))throw Error('Invalid native zoning scheduler store');
}
function frontage(s,id){
  if(!handle(id))throw Error('Invalid native zoning scheduler frontage handle');
  return id!==null&&s.frontagePool.isLive(id)?s.frontages.get(id)??null:null;
}
function activeGroup(s,index){return s.groupPool.handleAt(index)!==null?s.groups.get(index)??null:null;}
function zone(row){if(!uint32(row?.zoneId))throw Error('Invalid native zoning resource');return row.zoneId;}
function placedBlocks(s,row){
  if(!handle(row.placedHandle))throw Error('Invalid native zoning placed handle');
  return row.placedHandle!==null&&s.worldEntities.get(row.placedHandle)?.field364===-1;
}
export function nativeZoningGroupWidth(zoneId){
  if(!uint32(zoneId))throw Error('Invalid native zoning resource');
  return zoneId===0x617c1f67?48:zoneId===0x1c8b3668?80:24;
}
// 0085e7a0 with the eight zero mask words supplied by 00842f20. Getter
// 00856530 reads runtime global 00e0c368: require its value explicitly;
// do not substitute the unrelated MetaLot padding or a guessed constant.
export function isNativeZoningSeedEligible(s,id,overlapThreshold){
  store(s);if(!finite(overlapThreshold))throw Error('Missing native zoning overlap threshold');
  const row=frontage(s,id);if(!row)throw Error('Absent native zoning seed frontage');
  if(!Array.isArray(row.overlaps))throw Error('Missing native zoning overlap vector');
  let blocked=false;
  for(const entry of row.overlaps){
    if(!entry||!handle(entry.parcelId)||entry.parcelId===null||![entry.score2,entry.score3,entry.score4].every(finite))throw Error('Invalid native zoning seed overlap');
    if(!s.parcelPool.isLive(entry.parcelId))continue;
    const parcel=s.parcelsByIndex.get(indexOf(entry.parcelId));
    if(parcel?.id!==entry.parcelId)throw Error('Missing native zoning overlap parcel');
    if(f(entry.score2)<1||f(entry.score3)<f(overlapThreshold)||f(entry.score4)<f(overlapThreshold))blocked=true;
  }
  return zone(row)===0xffffffff&&!placedBlocks(s,row)&&!blocked;
}
function budget(limit){
  if(!Number.isInteger(limit)||limit<1)throw Error('Invalid native zoning scheduler work limit');
  let used=0;return ()=>{if(++used>limit)throw Error('Native zoning scheduler links did not converge');};
}
function finalize(s,index,allowPrevious,limit,tick){
  const group=activeGroup(s,index);if(!group)return null;
  const anchor=frontage(s,group.anchorId);if(!anchor)throw Error('Absent native zoning group anchor');
  const width=f(limit)<0?nativeZoningGroupWidth(zone(anchor)):f(limit);
  if(!finite(group.weight))throw Error('Invalid native zoning group weight');
  if(f(group.weight)>=width)return null;
  const matches=row=>row.groupIndex!==index&&activeGroup(s,row.groupIndex)!==null&&zone(row)===zone(anchor);
  // Source checks only the immediate next record. It does not search farther
  // in that direction. Its low-index precheck can accept a stale generation;
  // refuse that malformed link instead of dereferencing native null memory.
  if(!handle(anchor.next))throw Error('Invalid native zoning next link');
  if(anchor.next!==null&&s.frontagePool.handleAt(indexOf(anchor.next))!==null){
    tick();const next=frontage(s,anchor.next);if(!next)throw Error('Stale native zoning next link');
    if(matches(next)){mergeNativeZoningMetaLots(s,next.groupIndex,index);return next.groupIndex;}
  }
  if(allowPrevious){
    let id=anchor.previous,row;
    while((row=frontage(s,id))!==null){
      tick();if(matches(row)){mergeNativeZoningMetaLots(s,row.groupIndex,index);return row.groupIndex;}
      id=row.previous;
    }
  }
  return null;
}
export function finalizeNativeZoningGroup(s,index,{allowPrevious=true,limit=-1,workLimit=1000000}={}){
  store(s);if(!Number.isInteger(index)||typeof allowPrevious!=='boolean'||!finite(limit))throw Error('Invalid native zoning group finalization');
  return finalize(s,index,allowPrevious,limit,budget(workLimit));
}
export function validateNativeZoningSchedule(s,{roads,pathMask,zoneId,overlapThreshold,phase='all',workLimit=1000000}={}){
  store(s);if(!Array.isArray(roads)||!Array.isArray(pathMask)||pathMask.length!==8||!pathMask.every(uint32)||!uint32(zoneId)||!finite(overlapThreshold)||!['all','attached','zoned','empty'].includes(phase))throw Error('Invalid native zoning group schedule');
  for(const road of roads)if(!road||!uint32(road.pathType)||!Number.isInteger(road.skipByte)||road.skipByte<0||road.skipByte>255||!Array.isArray(road.endpointAt20)||road.endpointAt20.length!==2||!road.endpointAt20.every(handle))throw Error('Invalid native zoning road iteration record');
  budget(workLimit);
}
export function seedNativeZoningMetaLots(s,{roads,pathMask,zoneId,overlapThreshold,phase='all',workLimit=1000000}={}){
  validateNativeZoningSchedule(s,{roads,pathMask,zoneId,overlapThreshold,phase,workLimit});
  const tick=budget(workLimit),created=[];
  const allocate=()=>{s.groupPool.preflight(1);const index=indexOf(s.groupPool.allocate());s.groups.set(index,emptyNativeZoningMetaLot(index,1,{flags82:0}));created.push(index);return index;};
  const dirty=row=>{
    if(!Number.isInteger(row.processorIndex)||row.processorIndex< -1)throw Error('Invalid native zoning processor index');
    if(row.processorIndex>=0){const slot=s.processorSlots.get(row.processorIndex);if(!slot)throw Error('Missing native zoning processor slot');slot.dirty=true;}
  };
  for(const pass of phase==='all'?['attached','zoned','empty']:[phase])for(const road of roads){
    tick();if(road.skipByte!==0||road.pathType>=256||(pathMask[road.pathType>>>5]&(1<<(road.pathType&31)))===0)continue;
    for(const first of road.endpointAt20){
      let id=first,current=-1,placedIndex=-1,row;
      const finish=()=>{if(current!==-1)finalize(s,current,pass==='zoned',pass==='zoned'?-1:nativeZoningGroupWidth(zoneId),tick);current=-1;};
      while((row=frontage(s,id))!==null){
        tick();if(!Number.isInteger(row.groupIndex)||row.groupIndex< -1)throw Error('Invalid native zoning group index');
        if(pass==='attached'){
          if(!handle(row.placedHandle))throw Error('Invalid native zoning placed handle');
          if(row.placedHandle===null||placedBlocks(s,row)||row.groupIndex!==-1)current=-1;
          else{
            if(current===-1||indexOf(row.placedHandle)!==placedIndex){current=allocate();placedIndex=indexOf(row.placedHandle);}
            appendNativeZoningMetaLot(s,current,id);dirty(row);
          }
        }else if(pass==='zoned'){
          if(row.groupIndex!==-1)finish();
          else{
            if(current!==-1){const anchor=frontage(s,activeGroup(s,current)?.anchorId);if(!anchor)throw Error('Absent native zoning seed anchor');if(zone(anchor)!==zone(row))finish();}
            if(zone(row)===0xffffffff)finish();
            else{if(current===-1)current=allocate();appendNativeZoningMetaLot(s,current,id);if(f(activeGroup(s,current).weight)>=nativeZoningGroupWidth(zone(row)))finish();dirty(row);}
          }
        }else if(!isNativeZoningSeedEligible(s,id,overlapThreshold)||row.groupIndex!==-1)finish();
        else{if(current===-1)current=allocate();appendNativeZoningMetaLot(s,current,id);if(f(activeGroup(s,current).weight)>=nativeZoningGroupWidth(zoneId))finish();dirty(row);}
        id=row.previous;
      }
      if(pass!=='attached')finish();
    }
  }
  return {created};
}
