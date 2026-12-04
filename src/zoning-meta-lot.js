import {emptyNativeZoningLotGroup,initializeNativeZoningLotGroup,appendNativeZoningLotGroup,clearNativeZoningLotGroupParcels} from './zoning-lot-group.js';
import {NativeZoningGenerationPool} from './zoning-pools.js';
// 008597b0 / 00859840, merge 008566d0 and no-animation reset 00857130.
// Inputs include existing overlap records and a neighbor map. This does not
// generate overlaps, choose eligible initial groups or build preview caches.
const f=Math.fround,uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const indexOf=id=>parseInt(id.slice(8),16);
const handle=id=>id===null||(typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&indexOf(id)<=0x7fffffff);
export function emptyNativeZoningMetaLot(index,categoryMask,{processorIndex=-1,flags82=0}={}){
  if(!Number.isInteger(index)||index<0||index>0x7fffffff||!Number.isInteger(processorIndex)||processorIndex< -1||processorIndex>0x7fffffff||!Number.isInteger(flags82)||flags82<0||flags82>255)throw Error('Invalid native MetaLot slot');
  return {...emptyNativeZoningLotGroup(categoryMask),index,processorIndex,field78:0,field6c:0,field70:0,boundary:false,mixedPath:false,flags82};
}
export function nativeZoningFrontageNeighbor(id,neighbors){
  if(id===null||!handle(id)||!(neighbors instanceof Map))throw Error('Invalid native frontage neighbor lookup');
  if(!neighbors.has(id))return null;
  const value=neighbors.get(id);if(!handle(value))throw Error('Invalid native frontage neighbor value');return value;
}
function validateStore(s){
  if(!(s?.groupPool instanceof NativeZoningGenerationPool)||!(s.frontagePool instanceof NativeZoningGenerationPool)||!(s.parcelPool instanceof NativeZoningGenerationPool)||![s.groups,s.frontages,s.parcelsByIndex,s.neighbors,s.processorSlots,s.worldEntities].every(map=>map instanceof Map)||!finite(s.padding))throw Error('Invalid native MetaLot store');
}
function groupAt(s,index){
  const group=s.groupPool.handleAt(index)!==null?s.groups.get(index):null;
  if(!group||group.index!==index)throw Error('Absent or inactive native MetaLot group');return group;
}
function frontageAt(s,id){
  if(!handle(id)||id===null)throw Error('Invalid native MetaLot frontage handle');
  return s.frontagePool.isLive(id)?s.frontages.get(id)??null:null;
}
function parcelAt(s,id){
  if(id===null||!handle(id)||!s.parcelPool.isLive(id))return null;
  const parcel=s.parcelsByIndex.get(indexOf(id));return parcel?.id===id?parcel:null;
}
function processorAt(s,index){
  if(index<0)return null;const slot=s.processorSlots.get(index);
  if(!slot||!uint32(slot.field0c)||typeof slot.dirty!=='boolean')throw Error('Invalid native MetaLot processor slot');return slot;
}
function thresholds(s,frontage){
  if(!Array.isArray(frontage.dimensions)||frontage.dimensions.length!==3||!frontage.dimensions.every(finite))throw Error('Invalid native MetaLot frontage dimensions');
  return frontage.dimensions.slice(1).map(n=>{const d=f(Math.min(f(n),15)-f(s.padding));return f(d*d);});
}
function overlapState(entry){
  if(!entry||!handle(entry.parcelId)||!finite(entry.score2)||!finite(entry.distanceSquared))throw Error('Invalid native MetaLot overlap record');
}
function blockedOverlap(s,frontage){
  if(!Array.isArray(frontage.overlaps))throw Error('Missing native MetaLot overlap vector');
  // The derived append call passes eight zero mask words to 0085e600. In
  // that context 006dba90 can never pass a path mask, so any live parcel
  // with slot-2 score strictly below 1 blocks the candidate.
  return frontage.overlaps.some(entry=>{overlapState(entry);return parcelAt(s,entry.parcelId)!==null&&f(entry.score2)<1;});
}
function placedBlocks(s,frontage){
  if(!handle(frontage.placedHandle))throw Error('Invalid native MetaLot placed handle');
  if(frontage.placedHandle===null)return false;
  return s.worldEntities.get(frontage.placedHandle)?.field364===-1;
}
function initialize(s,group,frontage){
  initializeNativeZoningLotGroup(group,frontage,s.parcelsByIndex,{destroyParcel:s.destroyParcel});
  group.boundary=false;group.mixedPath=false;group.field78=0;
  group.field6c=frontage.color;group.field70=frontage.field54;
  if(nativeZoningFrontageNeighbor(frontage.id,s.neighbors)!==null&&frontage.next===null)group.boundary=true;
}
function beginAppend(s,group,frontage){
  const processor=processorAt(s,group.processorIndex);
  if(processor&&processor.field0c>0xfffffffb)throw Error('Native MetaLot processor reference overflow');
  if(!uint32(frontage.color)||!uint32(frontage.field54)||!uint32(frontage.zoneId)||!Number.isInteger(frontage.blockedByte)||frontage.blockedByte<0||frontage.blockedByte>255||typeof frontage.pathAllowed!=='boolean'||!Number.isInteger(frontage.groupIndex)||frontage.groupIndex< -1||frontage.groupIndex>0x7fffffff)throw Error('Invalid native MetaLot frontage state');
  const initialized=group.anchorId===null;
  if(initialized)initialize(s,group,frontage);
  else appendNativeZoningLotGroup(group,frontage,s.parcelsByIndex,{destroyParcel:s.destroyParcel});
  if(processor)processor.field0c+=4;
  if(!initialized){
    const previous=group.previous===frontage.previous,next=group.next===frontage.next;
    if((!previous&&!next)||(nativeZoningFrontageNeighbor(frontage.id,s.neighbors)!==null&&((previous&&frontage.previous===null)||(next&&frontage.next===null))))group.boundary=true;
    if(group.pathId!==frontage.pathId)group.mixedPath=true;
  }
  frontage.groupIndex=group.index;
}
function resetGroup(s,group,detachFrontages){
  clearNativeZoningLotGroupParcels(group,s.parcelsByIndex,{destroyParcel:s.destroyParcel});
  const processor=processorAt(s,group.processorIndex);
  if(processor){for(let i=0;i<group.members.length;i++)if(processor.field0c>4)processor.field0c-=4;processor.dirty=true;}
  if(detachFrontages)for(const id of group.members){const row=frontageAt(s,id);if(row)row.groupIndex=-1;}
  group.processorIndex=-1;group.members=[];group.anchorId=null;group.boundary=false;group.mixedPath=false;
}
function removeMergedGroup(s,group){
  resetGroup(s,group,false);
  const id=s.groupPool.handleAt(group.index);if(id===null)throw Error('Native MetaLot group was already removed');s.groupPool.release(id);
}
export function resetNativeZoningMetaLot(s,index,{detachFrontages=false}={}){
  validateStore(s);if(typeof detachFrontages!=='boolean')throw Error('Invalid native MetaLot detach option');
  const group=groupAt(s,index);resetGroup(s,group,detachFrontages);return group;
}
export function appendNativeZoningMetaLot(s,index,id,{processOverlaps=true,workLimit=1000000}={}){
  validateStore(s);if(typeof processOverlaps!=='boolean'||!Number.isInteger(workLimit)||workLimit<1)throw Error('Invalid native MetaLot work options');
  let work=0;const tick=()=>{if(++work>workLimit)throw Error('Native MetaLot overlap work did not converge');};
  function* append(groupIndex,frontageId,overlaps){
    tick();const group=groupAt(s,groupIndex),frontage=frontageAt(s,frontageId);if(!frontage)throw Error('Absent or stale native MetaLot frontage');
    let limit;
    if(overlaps){limit=thresholds(s,frontage);if(!Array.isArray(frontage.overlaps))throw Error('Missing native MetaLot overlap vector');frontage.overlaps.forEach(overlapState);}
    beginAppend(s,group,frontage);if(!overlaps)return;
    for(const entry of frontage.overlaps){
      tick();overlapState(entry);const parcel=parcelAt(s,entry.parcelId);
      if(!parcel||!(f(entry.distanceSquared)<limit[0]&&f(entry.distanceSquared)<limit[1]))continue;
      const candidate=frontageAt(s,parcel.owner);if(!candidate)continue;
      const anchorHandle=s.frontagePool.handleAt(indexOf(group.anchorId)),anchor=anchorHandle===null?null:s.frontages.get(anchorHandle);
      if(!anchor)throw Error('Native MetaLot anchor is absent');
      if(candidate.groupIndex===group.index||candidate.zoneId!==anchor.zoneId||placedBlocks(s,candidate)||candidate.blockedByte!==0||blockedOverlap(s,candidate)||!candidate.pathAllowed)continue;
      for(const back of candidate.overlaps){
        tick();overlapState(back);const backParcel=parcelAt(s,back.parcelId);
        if(!backParcel||backParcel.owner!==frontage.id)continue;
        const candidateLimit=thresholds(s,candidate);
        if(candidateLimit[0]<=f(back.distanceSquared)||candidateLimit[1]<=f(back.distanceSquared))break;
        if(candidate.groupIndex===group.index)continue; // Reject native duplicate-overlap self-merge defect.
        if(candidate.groupIndex===-1)yield {kind:'append',index:group.index,id:candidate.id,overlaps:true};
        else yield {kind:'merge',target:group.index,other:candidate.groupIndex};
      }
    }
  }
  function* merge(targetIndex,otherIndex){
    tick();if(targetIndex===otherIndex)return;
    const target=groupAt(s,targetIndex),other=groupAt(s,otherIndex),count=other.members.length;
    for(let i=0;i<count;i++){const member=frontageAt(s,other.members[i]);if(member)yield {kind:'append',index:targetIndex,id:member.id,overlaps:false};}
    target.flags82=(target.flags82|other.flags82)&255;removeMergedGroup(s,other);
  }
  // Explicit DFS preserves native recursive side-effect order without growing
  // the JavaScript call stack for a large connected overlap component.
  const stack=[append(index,id,processOverlaps)];
  while(stack.length){const result=stack.at(-1).next();if(result.done)stack.pop();else{const task=result.value;stack.push(task.kind==='append'?append(task.index,task.id,task.overlaps):merge(task.target,task.other));}}
  return groupAt(s,index);
}
// 008566d0 followed by 00857130(false) and manager pool release. This is
// also used by the original scheduler when a short group joins a neighbour.
export function mergeNativeZoningMetaLots(s,targetIndex,otherIndex){
  validateStore(s);const target=groupAt(s,targetIndex);
  if(targetIndex===otherIndex)return target;
  const other=groupAt(s,otherIndex),count=other.members.length;
  for(let i=0;i<count;i++)if(frontageAt(s,other.members[i]))appendNativeZoningMetaLot(s,targetIndex,other.members[i],{processOverlaps:false});
  target.flags82=(target.flags82|other.flags82)&255;removeMergedGroup(s,other);return target;
}
