import {NativeZoningGenerationPool} from './zoning-pools.js';
import {nativeZoningFrontageNeighbor,resetNativeZoningMetaLot} from './zoning-meta-lot.js';
import {seedNativeZoningMetaLots,validateNativeZoningSchedule} from './zoning-group-scheduler.js';
// 00856d90 cache rebuild, 008420f0 clear, and 00843250 activation order.
// These are native group metadata operations, not a rendered preview mesh.
const indexOf=id=>parseInt(id.slice(8),16);
const handle=id=>id===null||(typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&indexOf(id)<=0x7fffffff);
function manager(s){
  if(!(s?.groupPool instanceof NativeZoningGenerationPool)||!(s.frontagePool instanceof NativeZoningGenerationPool)||![s.groups,s.frontages,s.neighbors].every(m=>m instanceof Map))throw Error('Invalid native zoning group manager');
}
function frontage(s,id){
  if(!handle(id))throw Error('Invalid native zoning cache frontage handle');
  return id!==null&&s.frontagePool.isLive(id)?s.frontages.get(id)??null:null;
}
export function rebuildNativeZoningGroupCaches(s,index){
  manager(s);const group=s.groupPool.handleAt(index)!==null?s.groups.get(index):null;
  if(!group||group.index!==index||!Array.isArray(group.members)||typeof group.boundary!=='boolean'||typeof group.mixedPath!=='boolean')throw Error('Absent or invalid native zoning cache group');
  const boundaryHandles=new Map(),pathHandles=new Map();let firstNext=null,firstPrevious=null;
  if(group.boundary){
    for(const id of group.members){
      const row=frontage(s,id);if(!row)continue;
      for(const direction of ['next','previous']){
        // Only an explicit invalid link falls back to the neighbour map.
        // A non-null stale link resolves absent, with no second lookup.
        const link=row[direction]===null?nativeZoningFrontageNeighbor(id,s.neighbors):row[direction],other=frontage(s,link);
        if(other&&other.groupIndex!==group.index){
          if(!handle(other.id)||other.id===null)throw Error('Invalid native zoning cache self handle');
          if(!boundaryHandles.has(indexOf(other.id)))boundaryHandles.set(indexOf(other.id),other.id);
          if(direction==='next'&&firstNext===null)firstNext=other.id;
          if(direction==='previous'&&firstPrevious===null)firstPrevious=other.id;
        }
      }
      if(group.mixedPath){if(!handle(row.pathId))throw Error('Invalid native zoning cache path handle');const key=row.pathId===null?-1:indexOf(row.pathId);if(!pathHandles.has(key))pathHandles.set(key,row.pathId);}
    }
    if(group.mixedPath&&pathHandles.size===1){group.mixedPath=false;pathHandles.clear();}
    if(!group.mixedPath&&group.boundary&&boundaryHandles.size===2&&firstPrevious!==null&&firstNext!==null&&firstPrevious!==firstNext){
      group.boundary=false;group.previous=firstPrevious;group.next=firstNext;
    }
  }
  // 00695b20 compares signed low indices; 00693d30 copies both words.
  // Preserve the first generation value for each key and signed tree order.
  const handles=map=>[...map].sort(([a],[b])=>a-b).map(([,id])=>id);
  group.boundaryHandles=handles(boundaryHandles);group.pathHandles=handles(pathHandles);return group;
}
export function clearNativeZoningGroups(s){
  manager(s);
  for(const [index] of [...s.groups].sort(([a],[b])=>a-b))if(s.groupPool.handleAt(index)!==null)resetNativeZoningMetaLot(s,index,{detachFrontages:true});
  // 00623450 clears generation/free-vector lengths; it does not individually
  // release slots or retain generation numbers between manager rebuilds.
  s.groupPool=new NativeZoningGenerationPool();s.groups.clear();s.lastZoneId=0;
}
export function activateNativeZoningGroups(s,options){
  // Validate required scheduling inputs before clearing the previous state.
  if(!options||options.phase&&options.phase!=='all')throw Error('Invalid native zoning activation inputs');
  validateNativeZoningSchedule(s,{...options,phase:'all'});
  clearNativeZoningGroups(s);const result=seedNativeZoningMetaLots(s,{...options,phase:'all'});
  for(const [index] of [...s.groups].sort(([a],[b])=>a-b))if(s.groupPool.handleAt(index)!==null)rebuildNativeZoningGroupCaches(s,index);
  s.lastZoneId=options.zoneId;return result;
}
