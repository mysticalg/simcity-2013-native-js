import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeZoningGenerationPool,NativeZoningCornerReferences} from '../src/zoning-pools.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-pools.json',import.meta.url),'utf8'));
test('generation and reference pools match 900 original instruction operations including LIFO reuse',()=>{
  assert.equal(source.cases.length,6);
  for(const row of source.cases){
    let pool=row.mode==='generation'?new NativeZoningGenerationPool(row.initial):new NativeZoningCornerReferences(row.initial);
    for(const [index,step] of row.steps.entries()){
      if(row.mode==='references')assert.equal(pool[step.operation](step.index),step.result);
      else if(step.operation==='allocate')assert.equal(pool.allocate(),step.result);
      else{const generation=pool.snapshot().values[step.index],id=generation.toString(16).padStart(8,'0')+step.index.toString(16).padStart(8,'0');assert.equal(pool.isLive(id),true);pool.release(id);assert.equal(pool.isLive(id),false);}
      assert.deepEqual(pool.snapshot(),step.expected,'native '+row.mode+' step '+index);
      if(index%17===0)pool=row.mode==='generation'?new NativeZoningGenerationPool(pool.snapshot()):new NativeZoningCornerReferences(pool.snapshot());
    }
  }
});
test('reusing a frontage index never grants an old handle access to the new record',()=>{
  const pool=new NativeZoningGenerationPool(),old=pool.allocate();pool.release(old);const current=pool.allocate();
  assert.notEqual(old,current);assert.equal(old.slice(8),current.slice(8));assert.equal(pool.isLive(old),false);assert.equal(pool.isLive(current),true);
  const before=pool.snapshot();assert.throws(()=>pool.release(old),/stale/);assert.deepEqual(pool.snapshot(),before);
  const saved=pool.snapshot();saved.values[0]=0xffffffff;assert.equal(pool.isLive(current),true,'snapshots do not alias live generations');
});
test('bad free stacks, repeated releases and arithmetic overflow are refused before state changes',()=>{
  assert.throws(()=>new NativeZoningGenerationPool({values:[0],free:[0]}),/free stack/);
  assert.throws(()=>new NativeZoningCornerReferences({values:[0],free:[]}),/free stack/);
  const exhausted=new NativeZoningGenerationPool({values:[0xffffffff],free:[0]}),before=exhausted.snapshot();
  assert.throws(()=>exhausted.allocate(),/exhausted/);assert.deepEqual(exhausted.snapshot(),before);
  const corners=new NativeZoningCornerReferences(),index=corners.allocate();assert.equal(corners.retain(index),2);assert.equal(corners.release(index),1);assert.equal(corners.release(index),0);
  const released=corners.snapshot();assert.throws(()=>corners.release(index),/unused/);assert.throws(()=>corners.retain(index),/released/);assert.deepEqual(corners.snapshot(),released);
  const overflow=new NativeZoningCornerReferences({values:[0xffffffff],free:[]});assert.throws(()=>overflow.retain(0),/overflow/);assert.equal(overflow.snapshot().values[0],0xffffffff);
});
