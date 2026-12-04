import {NativeZoningGenerationPool} from '../../src/zoning-pools.js';
import {emptyNativeZoningMetaLot,appendNativeZoningMetaLot} from '../../src/zoning-meta-lot.js';
const f=Math.fround,id=(i,g=0)=>g.toString(16).padStart(8,'0')+i.toString(16).padStart(8,'0');
export function nativeZoningState(row){
  const frontages=new Map(),parcelsByIndex=new Map(),count=row.frontages.length;
  row.frontages.forEach((r,i)=>{
    frontages.set(id(i),{id:id(i),pathId:id(0),previous:r.previous,next:r.next,start:f(i*.1),end:f((i+1)*.1),frontageLength:r.frontageLength,center:[i*8,0,0],parcelIndices:[i],dimensions:[64,8,8],color:0xff112233,field54:0x12345678,groupIndex:-1,pathAllowed:true,blockedByte:0,placedHandle:null,overlaps:[],processorIndex:-1,...r});
    parcelsByIndex.set(i,{id:id(i),owner:id(i),active:true,mask:1,references:1});
  });
  const s={frontages,parcelsByIndex,groups:new Map(),groupPool:new NativeZoningGenerationPool(),frontagePool:new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]}),parcelPool:new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]}),neighbors:new Map(row.neighbors??[]),processorSlots:new Map([0,1,2].map(i=>[i,{field0c:4,dirty:false}])),worldEntities:new Map(row.worldEntities??[]),padding:0};
  for(const members of row.initialGroups??[]){const index=parseInt(s.groupPool.allocate().slice(8),16);s.groups.set(index,emptyNativeZoningMetaLot(index,1));for(const member of members)appendNativeZoningMetaLot(s,index,member,{processOverlaps:false});}
  s.lastZoneId=row.lastZoneId??0;return s;
}
export function snapshotNativeZoningState(s,created){
  return {created,groups:[...s.groups].filter(([i])=>s.groupPool.handleAt(i)!==null).sort(([a],[b])=>a-b).map(([,g])=>g),groupIndices:[...s.frontages.values()].map(r=>r.groupIndex),parcelRefs:[...s.parcelsByIndex.values()].map(r=>r.references),groupGenerations:s.groupPool.snapshot().values,groupFree:s.groupPool.snapshot().free,dirty:[...s.processorSlots.values()].map(r=>r.dirty)};
}
