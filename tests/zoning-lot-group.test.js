import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeNativeZoningLotGroup,appendNativeZoningLotGroup,emptyNativeZoningLotGroup,validateNativeZoningLotGroupSnapshot} from '../src/zoning-lot-group.js';
import {nativeZoningIntervals} from '../src/zoning-intervals.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-lot-group.json',import.meta.url),'utf8'));
test('base LotGroup operations match original instructions across 86 sequences including native allocations',()=>{
  assert.equal(source.cases.length,86);assert.equal(source.cases.filter(row=>row.origin==='native-allocation-combined-driver').length,6);
  for(const [index,row] of source.cases.entries()){
    const group=structuredClone(row.initial),parcels=new Map(row.parcels.map((p,i)=>[i,{...p}])),frontages=new Map(row.frontages.map(r=>[r.id,r]));
    validateNativeZoningLotGroupSnapshot(group);
    for(const [i,action] of row.actions.entries()){
      let initialized=null;
      if(action.operation==='initialize')initializeNativeZoningLotGroup(group,frontages.get(action.id),parcels);
      else initialized=appendNativeZoningLotGroup(group,frontages.get(action.id),parcels);
      assert.deepEqual({initialized,group,parcelReferences:[...parcels.values()].map(p=>p.references)},row.expected[i],'native group '+index+' operation '+i);
    }
  }
});
test('the original group keeps explicit linked members for command range assembly',()=>{
  const row=source.cases.find(row=>row.origin==='native-allocation-combined-driver'),group=emptyNativeZoningLotGroup(0),parcels=new Map(row.parcels.map((p,i)=>[i,{...p}]));
  for(const record of row.frontages)appendNativeZoningLotGroup(group,record,parcels);
  const records=row.frontages.map(r=>({...r,pathIndex:parseInt(r.pathId.slice(8),16),zoneId:0xffffffff}));
  assert.equal(nativeZoningIntervals(group.members,records).length,1);
  assert.deepEqual(group.members,row.frontages.map(r=>r.id));
  assert.equal(group.previous,null);assert.equal(group.next,null);
});
test('bad references, unavailable destruction and a zero total weight cannot partially alter a group',()=>{
  const row=source.cases[0],group=emptyNativeZoningLotGroup(1),record={...row.frontages[0],frontageLength:0},parcels=new Map(row.parcels.map((p,i)=>[i,{...p}]));
  initializeNativeZoningLotGroup(group,record,parcels);const before=structuredClone(group),counts=[...parcels.values()].map(p=>p.references);
  assert.throws(()=>appendNativeZoningLotGroup(group,record,parcels),/Nonfinite/);assert.deepEqual(group,before);assert.deepEqual([...parcels.values()].map(p=>p.references),counts);
  group.parcels=[0];parcels.get(0).references=1;const owned=structuredClone(group);
  assert.throws(()=>initializeNativeZoningLotGroup(group,row.frontages[1],parcels),/requires parcel destruction/);assert.deepEqual(group,owned);assert.equal(parcels.get(0).references,1);
  assert.throws(()=>appendNativeZoningLotGroup(group,{...record,id:'ffffffffffffffff'},parcels),/frontage/);
  assert.throws(()=>validateNativeZoningLotGroupSnapshot({...group,members:['broken']}),/snapshot collections/);
  assert.throws(()=>validateNativeZoningLotGroupSnapshot({...group,parcels:[.5]}),/snapshot collections/);
});
