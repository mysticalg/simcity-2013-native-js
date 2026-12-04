import{test}from'node:test';import assert from'node:assert/strict';import{ZoningParcels}from'../src/zoning-parcels.js';
const id=n=>BigInt(n).toString(16).padStart(16,'0'),zone=id(0xc51657e5),other=id(0x617c1f67),building=id(1000),make=()=>new ZoningParcels({format:1,lotIds:[id(1),id(2)],cells:[10,11,12].map((n,i)=>({id:id(n),lot:id(i===2?2:1),zone:null,categoryMask:0,placedLot:null}))});
test('painting permissions does not create a building and coalesces dirty lot updates',()=>{
 const state=make();assert.equal(state.paint([id(10),id(11)],zone,4),2);assert.equal(state.revision,1);assert.ok(state.snapshot().cells.every(c=>c.placedLot===null));assert.equal(state.paint([id(10)],zone,4),0);assert.equal(state.revision,1);
 state.paint([id(12)],zone,4);let batch=state.pendingLots(1);assert.deepEqual(batch.lots,[id(1)]);assert.deepEqual(state.pendingLots(1),batch);state.completeDirtyLots(batch);batch=state.pendingLots(1);assert.deepEqual(batch.lots,[id(2)]);state.completeDirtyLots(batch);assert.deepEqual(state.pendingLots(1).lots,[]);
});
test('unknown selections and occupied rezone cannot partially edit earlier selected parcels',()=>{
 const state=make();state.paint([id(10),id(11)],zone,4);state.recordPlacement([id(11)],building,4);const before=state.snapshot();
 assert.throws(()=>state.paint([id(10),id(99)],other,2),/Unknown/);assert.deepEqual(state.snapshot(),before);
 assert.throws(()=>state.paint([id(10),id(11)],other,2),/lifecycle/);assert.deepEqual(state.snapshot(),before);assert.throws(()=>state.paint([id(11)],null,0),/lifecycle/);
 state.recordRemoval(building);assert.equal(state.paint([id(10),id(11)],other,2),2);assert.ok(state.snapshot().cells.slice(0,2).every(c=>c.zone===other&&c.placedLot===null));
});
test('placement recording respects raw masks including high bits without overwriting occupied cells',()=>{
 const state=make();state.paint([id(10)],zone,0x80000000);assert.equal(state.recordPlacement([id(10)],building,0x80000000),1);const before=state.snapshot();assert.throws(()=>state.recordPlacement([id(10)],id(1001),0x80000000),/occupied/);assert.throws(()=>state.recordPlacement([id(11)],building,4),/Incompatible/);assert.deepEqual(state.snapshot(),before);
});
test('snapshot round trips preserve identities, cell order and pending work without shared mutable references',()=>{
 const state=make();state.paint([id(12),id(10)],zone,4);state.recordPlacement([id(10)],'fffffffe00000001',4);const snapshot=state.snapshot(),restored=new ZoningParcels(JSON.parse(JSON.stringify(snapshot)));assert.deepEqual(restored.snapshot(),snapshot);snapshot.cells[0].zone=other;snapshot.dirtyLots.length=0;assert.notDeepEqual(state.snapshot(),snapshot);assert.deepEqual(restored.pendingLots(2).lots,[id(2),id(1)]);
 for(const alter of [s=>s.cells[0].lot=id(99),s=>s.cells.push({...s.cells[0]}),s=>s.cells[0].placedLot='ffffffffffffffff',s=>s.dirtyLots.push(id(99))]){const bad=state.snapshot();alter(bad);assert.throws(()=>new ZoningParcels(bad),/Invalid/);}
});

test('pending work remains queued after concurrent edits or an invalid acknowledgement',()=>{
 const state=make();state.paint([id(10)],zone,4);const batch=state.pendingLots(1);state.paint([id(12)],other,4);assert.throws(()=>state.completeDirtyLots(batch),/Stale/);assert.deepEqual(state.pendingLots(2).lots,[id(1),id(2)]);const before=state.snapshot();assert.throws(()=>state.completeDirtyLots({revision:state.revision,lots:[id(1),id(99)]}),/Invalid/);assert.deepEqual(state.snapshot(),before);assert.throws(()=>state.recordPlacement([id(10),id(12)],building,4),/Incompatible/);assert.deepEqual(state.snapshot(),before);
});
