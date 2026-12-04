import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyNativeZoningMetaLot,appendNativeZoningMetaLot,nativeZoningFrontageNeighbor} from '../src/zoning-meta-lot.js';
import {NativeZoningGenerationPool} from '../src/zoning-pools.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-meta-lot.json',import.meta.url),'utf8')),f=Math.fround;
const id=(i,g=0)=>g.toString(16).padStart(8,'0')+i.toString(16).padStart(8,'0');
function state(o){
  const processorIndex=o.processorIndex??-1,merge=o.merge??false;
  const groups=new Map([0,1].map(i=>[i,emptyNativeZoningMetaLot(i,1,{processorIndex,flags82:i===0?(o.flags82??1):(o.otherFlags82??2)})]));
  if(merge)Object.assign(groups.get(1),{weight:16,pathId:id(0),anchorId:id(1),start:f(.1),end:f(.3),center:[12,0,0],members:[id(1),id(2)],parcels:[1,2]});
  const frontages=new Map(),parcelsByIndex=new Map();
  for(let i=0;i<3;i++){
    frontages.set(id(i),{id:id(i),pathId:o.mixedPath&&i===1?id(2):id(0),previous:null,next:null,frontageLength:8,center:[i*8,0,0],start:f(i*.1),end:f((i+1)*.1),parcelIndices:[i],dimensions:[64,...(o.dimensions??[8,8])],zoneId:i===1&&o.sameZone===false?0xc51657e5:(o.zoneId??0xffffffff),color:0xff000000+i*0x112233,field54:0x12345600+i,groupIndex:merge&&i>0?1:-1,pathAllowed:i===1?(o.pathAllowed??true):true,blockedByte:i===1?(o.blockedByte??0):0,placedHandle:i===1&&o.placed!==undefined&&o.placed!==null?id(o.placed==='missing'?2:1):null,overlaps:[]});
    parcelsByIndex.set(i,{id:id(i),owner:id(i),active:true,mask:1,references:merge&&i>0?2:1});
  }
  frontages.get(id(0)).overlaps=[{parcelId:id(1,o.staleOuter?2:0),score2:2,distanceSquared:o.distance??16}];
  if(o.reciprocal!==false)frontages.get(id(1)).overlaps=Array.from({length:o.reciprocalCount??1},()=>({parcelId:id(0,o.staleBacklink?2:0),score2:o.score2??2,distanceSquared:o.backDistance??16}));
  const neighbors=new Map([[id(0,2),id(2)]]);if(o.neighbors){neighbors.set(id(0),id(1));neighbors.set(id(1),id(2));}
  return {groups,frontages,parcelsByIndex,neighbors,processorSlots:new Map([[0,{field0c:merge&&processorIndex>=0?12:4,dirty:false}],[1,{field0c:4,dirty:false}]]),worldEntities:new Map([[id(1),{field364:o.placed==='blocking'?-1:0}]]),padding:o.padding??0,frontagePool:new NativeZoningGenerationPool({values:[0,0,0],free:[]}),parcelPool:new NativeZoningGenerationPool({values:[0,0,0],free:[]}),groupPool:new NativeZoningGenerationPool({values:[0,0],free:[]})};
}
function snapshot(s){return {groups:[...s.groups.values()],groupIndices:[...s.frontages.values()].map(r=>r.groupIndex),parcelRefs:[...s.parcelsByIndex.values()].map(r=>r.references),groupGenerations:s.groupPool.snapshot().values,groupFree:s.groupPool.snapshot().free,processorSlots:[...s.processorSlots.values()]};}
test('derived MetaLot overlap traversal and merge match 116 complete original instruction cases',()=>{
  const cases=source.cases.filter(row=>!row.knownNativeDefect);assert.equal(cases.length,116);
  for(const [i,row] of cases.entries()){
    const s=state(row.options);appendNativeZoningMetaLot(s,0,id(0));assert.deepEqual(snapshot(s),row.expected,'native MetaLot '+i);
  }
});
test('a duplicate reciprocal overlap cannot merge and free the active target group',()=>{
  const row=source.cases.find(row=>row.knownNativeDefect);assert.equal(row.expected.groupGenerations[0]&1,1,'original instructions reproduce the inactive target slot');
  assert.deepEqual(row.expected.groups[0].members,[]);
  const s=state(row.options);appendNativeZoningMetaLot(s,0,id(0));
  assert.equal(s.groupPool.handleAt(0),id(0));assert.deepEqual(s.groups.get(0).members,[id(0),id(1),id(2)]);
  assert.deepEqual([...s.frontages.values()].map(r=>r.groupIndex),[0,0,0]);assert.deepEqual([...s.parcelsByIndex.values()].map(r=>r.references),[2,2,2]);assert.deepEqual(s.groupPool.snapshot().free,[1]);
});
test('native neighbor lookup preserves generation identity and the index accessor refuses freed slots',()=>{
  const neighbors=new Map([[id(0,2),id(2)]]);assert.equal(nativeZoningFrontageNeighbor(id(0),neighbors),null);assert.equal(nativeZoningFrontageNeighbor(id(0,2),neighbors),id(2));
  const pool=new NativeZoningGenerationPool({values:[0,1],free:[1]});assert.equal(pool.handleAt(1),null);assert.equal(pool.handleAt(-1),null);const reused=pool.allocate();assert.equal(pool.handleAt(1),reused);
  assert.throws(()=>nativeZoningFrontageNeighbor(id(0),new Map([[id(0),undefined]])),/neighbor value/);
});
test('overlap growth uses a depth-first work stack for a large connected frontage component',()=>{
  const count=6000,s=state({}),group=emptyNativeZoningMetaLot(0,1);s.groups=new Map([[0,group]]);s.groupPool=new NativeZoningGenerationPool();s.groupPool.allocate();
  s.frontages.clear();s.parcelsByIndex.clear();s.frontagePool=new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]});s.parcelPool=new NativeZoningGenerationPool({values:Array(count).fill(0),free:[]});s.neighbors.clear();
  const template=state({}).frontages.get(id(0));
  for(let i=0;i<count;i++){
    s.frontages.set(id(i),{...template,id:id(i),groupIndex:-1,center:[i,0,0],start:f(i*.01),end:f((i+1)*.01),parcelIndices:[i],overlaps:[i-1,i+1].filter(n=>n>=0&&n<count).map(n=>({parcelId:id(n),score2:2,distanceSquared:16}))});
    s.parcelsByIndex.set(i,{id:id(i),owner:id(i),active:true,mask:1,references:1});
  }
  appendNativeZoningMetaLot(s,0,id(0));assert.equal(group.members.length,count);assert.equal(new Set(group.members).size,count);assert.equal(group.members.at(-1),id(count-1));assert.ok([...s.parcelsByIndex.values()].every(p=>p.references===2));
});
