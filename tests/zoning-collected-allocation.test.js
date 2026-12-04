import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allocateNativeZoningRoadRange} from '../src/zoning-allocation.js';
import {nativeAllocationState,snapshotNativeAllocationState} from './helpers/native-allocation-state.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-collected-allocation.json',import.meta.url),'utf8'));
const junctionSource=JSON.parse(readFileSync(new URL('./fixtures/native-junction-allocation.json',import.meta.url),'utf8'));
const transport=row=>({...row.transport,segments:new Map(row.transport.segments),paths:new Map(row.transport.paths)});
test('collected and classified road ranges allocate the original parcels, links and references',()=>{
  assert.equal(source.cases.length,6);let count=0;
  for(const [i,row] of source.cases.entries()){
    const s=nativeAllocationState(row),input=row.collectedSource,{geometry,dimensions,metadata}=row.allocations[0];
    const {ids,...rangeState}=allocateNativeZoningRoadRange(s.store,transport(input),input.pathIndex,{geometry,dimensions,metadata,width:input.options.width,requestedStart:input.requestedStart,requestedEnd:input.requestedEnd});
    assert.deepEqual({...snapshotNativeAllocationState(s,ids),rangeState},row.expected,'native collected allocation '+i);count+=ids.length;
    for(const id of ids){const front=s.store.frontages.get(id);for(const p of front.parcelIndices)assert.equal(s.store.parcels.get('00000000'+p.toString(16).padStart(8,'0')).owner,id);}
  }
  assert.equal(count,158);
});
test('a mismatched collected path identity is refused before allocating persistent state',()=>{
  const row=source.cases[0],s=nativeAllocationState(row),before=snapshotNativeAllocationState(s,[]),input=row.collectedSource,allocation=row.allocations[0];
  assert.throws(()=>allocateNativeZoningRoadRange(s.store,transport(input),1,{...allocation,width:12}),/path metadata/);assert.deepEqual(snapshotNativeAllocationState(s,[]),before);
});
test('junction-derived ranges persist the original parcel geometry and references on both sides',()=>{
  assert.equal(junctionSource.cases.length,6);let count=0;
  for(const [i,row] of junctionSource.cases.entries()){
    const s=nativeAllocationState(row),input=row.collectedSource,{geometry,dimensions,metadata}=row.allocations[0];
    const {ids,...rangeState}=allocateNativeZoningRoadRange(s.store,transport(input),input.pathIndex,{geometry,dimensions,metadata,width:input.options.width,roadKey:input.roadKey,junctions:input.junctions});
    assert.deepEqual({...snapshotNativeAllocationState(s,ids),rangeState},row.expected,'native junction allocation '+i);count+=ids.length;
  }
  assert.equal(count,126);
});
