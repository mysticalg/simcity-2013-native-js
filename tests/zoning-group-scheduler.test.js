import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeZoningGenerationPool} from '../src/zoning-pools.js';
import {emptyNativeZoningMetaLot,appendNativeZoningMetaLot} from '../src/zoning-meta-lot.js';
import {seedNativeZoningMetaLots,finalizeNativeZoningGroup,isNativeZoningSeedEligible,nativeZoningGroupWidth} from '../src/zoning-group-scheduler.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-scheduler.json',import.meta.url),'utf8')),f=Math.fround;
const id=(i,g=0)=>g.toString(16).padStart(8,'0')+i.toString(16).padStart(8,'0');
function state(row){
  const frontages=new Map(),parcelsByIndex=new Map(),count=row.frontages.length;
  row.frontages.forEach((r,i)=>{
    frontages.set(id(i),{id:id(i),pathId:id(0),previous:r.previous,next:r.next,start:f(i*.1),end:f((i+1)*.1),frontageLength:r.frontageLength,center:[i*8,0,0],parcelIndices:[i],dimensions:[64,8,8],color:0xff112233,field54:0x12345678,groupIndex:-1,pathAllowed:true,blockedByte:0,placedHandle:null,overlaps:[],processorIndex:-1,...r});
    parcelsByIndex.set(i,{id:id(i),owner:id(i),active:true,mask:1,references:1});
  });
  const s={frontages,parcelsByIndex,groups:new Map(),groupPool:new NativeZoningGenerationPool(),frontagePool:new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]}),parcelPool:new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]}),neighbors:new Map(),processorSlots:new Map([0,1,2].map(i=>[i,{field0c:4,dirty:false}])),worldEntities:new Map(row.worldEntities??[]),padding:0};
  for(const members of row.initialGroups??[]){const index=parseInt(s.groupPool.allocate().slice(8),16);s.groups.set(index,emptyNativeZoningMetaLot(index,1));for(const member of members)appendNativeZoningMetaLot(s,index,member,{processOverlaps:false});}
  return s;
}
function snapshot(s,created){
  return {created,groups:[...s.groups].filter(([i])=>s.groupPool.handleAt(i)!==null).sort(([a],[b])=>a-b).map(([,g])=>g),groupIndices:[...s.frontages.values()].map(r=>r.groupIndex),parcelRefs:[...s.parcelsByIndex.values()].map(r=>r.references),groupGenerations:s.groupPool.snapshot().values,groupFree:s.groupPool.snapshot().free,dirty:[...s.processorSlots.values()].map(r=>r.dirty)};
}
test('original seed phases, eligibility and short-group finalization match captured instructions',()=>{
  assert.ok(source.cases.length>=200);
  source.cases.forEach((row,i)=>{
    const s=state(row);let created=[];
    if(row.operation==='eligible'){assert.equal(isNativeZoningSeedEligible(s,id(row.index),row.options.overlapThreshold),row.expected,'eligibility '+i);return;}
    if(row.operation==='finalize')finalizeNativeZoningGroup(s,row.index,{allowPrevious:row.allowPrevious,limit:row.limit});
    else ({created}=seedNativeZoningMetaLots(s,row.options));
    assert.deepEqual(snapshot(s,created),row.expected,'scheduler '+i+' '+JSON.stringify(row.options));
  });
});
test('native RCI grouping widths are resource-specific with the source fallback',()=>{
  assert.equal(nativeZoningGroupWidth(0xc51657e5),24);assert.equal(nativeZoningGroupWidth(0x617c1f67),48);assert.equal(nativeZoningGroupWidth(0x1c8b3668),80);assert.equal(nativeZoningGroupWidth(0xffffffff),24);
  assert.throws(()=>nativeZoningGroupWidth(-1),/resource/);
});
test('scheduler refuses missing runtime threshold and bounds cyclic source links',()=>{
  const row=structuredClone(source.cases.find(r=>!r.operation)),s=state(row);
  assert.throws(()=>seedNativeZoningMetaLots(s,{...row.options,overlapThreshold:undefined}),/schedule/);
  s.frontages.get(id(0)).previous=id(0);
  assert.throws(()=>seedNativeZoningMetaLots(s,{...row.options,workLimit:32}),/converge/);
});
test('short groups check only immediate next but may scan previous records',()=>{
  const row=source.cases.find(r=>r.operation==='finalize'&&r.limit===24&&r.allowPrevious&&r.initialGroups[1][0]===id(0));
  const forwardOnly=state(row);assert.equal(finalizeNativeZoningGroup(forwardOnly,0,{allowPrevious:false}),null);assert.equal(forwardOnly.groupPool.handleAt(0),id(0));
  const both=state(row);assert.equal(finalizeNativeZoningGroup(both,0),2);assert.equal(both.groupPool.handleAt(0),null);assert.deepEqual(both.groups.get(2).members,[id(4),id(2)]);
});
test('a stale immediate next generation cannot cause a null-pointer equivalent during finalization',()=>{
  const row=source.cases.find(r=>r.operation==='finalize'&&r.limit===24),s=state(row);
  s.frontages.get(id(2)).next=id(1,2);
  assert.throws(()=>finalizeNativeZoningGroup(s,0),/Stale native zoning next link/);assert.equal(s.groupPool.handleAt(0),id(0));
});
