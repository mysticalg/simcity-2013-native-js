import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allocateNativeZoningFrontage,allocateNativeZoningFrontageChain} from '../src/zoning-allocation.js';
import {NativeZoningGenerationPool,NativeZoningCornerReferences} from '../src/zoning-pools.js';
import {nativeZoningIntervals} from '../src/zoning-intervals.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-allocation.json',import.meta.url),'utf8')),f=Math.fround;
function state(row){
  const indexed=[],terrainQueries=[];
  const store={bounds:[...row.options.bounds],cornerPool:new NativeZoningCornerReferences(row.initial.corners),parcelPool:new NativeZoningGenerationPool(row.initial.parcels),frontagePool:new NativeZoningGenerationPool(row.initial.frontages),corners:[],parcels:new Map(),frontages:new Map(),paths:new Map([['0000000000000000',{id:'0000000000000000',pathType:row.options.pathType}]]),pathTypeMask:[...row.options.pathTypeMask],endpoints:{at20:[null,null],at30:[null,null]},processorSlots:new Map([[0,{field0c:4,dirty:false}],[1,{field0c:4,dirty:false}]]),insertParcel:parcel=>indexed.push(parcel.id),sampleTerrain:point=>{terrainQueries.push(point);return [point[0],point[1],f(f(f(point[0]*.1)+f(point[1]*.05))+row.options.terrainZ)];}};
  return {store,indexed,terrainQueries};
}
function snapshot(state,ids){const {store,indexed,terrainQueries}=state;return {ids,frontages:[...store.frontages.values()],parcels:[...store.parcels.values()].sort((a,b)=>parseInt(a.id.slice(8),16)-parseInt(b.id.slice(8),16)),corners:store.corners,pools:{corners:store.cornerPool.snapshot(),parcels:store.parcelPool.snapshot(),frontages:store.frontagePool.snapshot()},endpoints:store.endpoints,indexed,terrainQueries,processorSlots:[...store.processorSlots.values()]};}
test('road-bound frontage allocation matches 64 complete original instruction cases',()=>{
  const cases=source.cases.filter(row=>!row.driver);assert.equal(cases.length,64);
  for(const [i,row] of cases.entries()){
    const s=state(row),ids=[];let previousId=null;
    for(const allocation of row.allocations){previousId=allocateNativeZoningFrontage(s.store,{...allocation,previousId}).id;ids.push(previousId);}
    assert.deepEqual(snapshot(s,ids),row.expected,'native allocation '+i);
  }
});
test('complete curve walk and allocation match six original driver-plus-allocator executions',()=>{
  const cases=source.cases.filter(row=>row.driver);assert.equal(cases.length,6);
  for(const [i,row] of cases.entries()){
    const s=state(row),{curves,...options}=row.driver;
    const {ids,...driverState}=allocateNativeZoningFrontageChain(s.store,curves,{...row.allocations[0],...options});
    assert.deepEqual({...snapshot(s,ids),driverState},row.expected,'native chain allocation '+i);
  }
});
test('allocated parcel ownership and signed frontage links feed the native command assembler',()=>{
  for(const row of source.cases.filter(row=>row.allocations.length===3&&row.allocations[0].metadata.side!==0)){
    const s=state(row);let previousId=null;
    for(const item of row.allocations)previousId=allocateNativeZoningFrontage(s.store,{...item,previousId}).id;
    const records=[...s.store.frontages.values()].map(row=>({...row,pathIndex:parseInt(row.pathId.slice(8),16)}));
    assert.equal(nativeZoningIntervals(records.map(row=>row.id),records).length,1);
    for(const parcel of s.store.parcels.values())assert.equal(s.store.frontagePool.isLive(parcel.owner),true);
    assert.ok(s.store.cornerPool.snapshot().values.every(count=>count===1));
  }
});
test('invalid geometry, metadata and terrain fail before persistent allocation',()=>{
  const row=source.cases[0],s=state(row),before=snapshot(s,[]),item=row.allocations[0];
  assert.throws(()=>allocateNativeZoningFrontage(s.store,{...item,dimensions:[-1,64]}),/descriptor/);
  assert.deepEqual(snapshot(s,[]),before);
  const crossing=source.cases.find(row=>row.expected.terrainQueries.length),t=state(crossing);t.store.sampleTerrain=()=>[NaN,0,0];
  assert.throws(()=>allocateNativeZoningFrontage(t.store,crossing.allocations[0]),/terrain sample/);
  assert.equal(t.store.frontages.size,0);assert.equal(t.store.cornerPool.snapshot().values.length,0);
  assert.throws(()=>allocateNativeZoningFrontage(s.store,{...item,metadata:null}),/road-bound/);
  assert.throws(()=>allocateNativeZoningFrontage(s.store,{...item,metadata:{...item.metadata,side:3e38,startFraction:3e38}}),/Nonfinite/);
  assert.deepEqual(snapshot(s,[]),before,'range overflow cannot allocate half a frontage');
});
