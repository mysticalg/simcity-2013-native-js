import {test} from 'node:test';
import {nativeZoningState as state,snapshotNativeZoningState as snapshot} from './helpers/native-zoning-state.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seedNativeZoningMetaLots,finalizeNativeZoningGroup,isNativeZoningSeedEligible,nativeZoningGroupWidth} from '../src/zoning-group-scheduler.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-scheduler.json',import.meta.url),'utf8')),f=Math.fround;
const id=(i,g=0)=>g.toString(16).padStart(8,'0')+i.toString(16).padStart(8,'0');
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
