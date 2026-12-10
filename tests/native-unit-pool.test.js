import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeUnitPool} from '../src/native-unit-pool.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-pool.json',import.meta.url)));
test('Unit pool matches240 original allocation, postFillProps stamp and cleanup executions',()=>{
 assert.equal(fixture.cases.length,240);
 for(const row of fixture.cases){const pool=new NativeUnitPool(row.initial),slot=pool.allocate();assert.equal(slot,row.slot);assert.deepEqual(pool.snapshot(),row.allocated);const reference=pool.finishSetup(slot);assert.deepEqual(pool.snapshot(),row.setup);assert.deepEqual(reference,{slot,stamp:row.setup.stamps574[slot]});assert.equal(pool.resolve(reference),slot);const calls=[];pool.release(slot,value=>calls.push(['resetUnit',value]));assert.deepEqual(pool.snapshot(),row.released);assert.deepEqual(calls,[row.calls.at(-1)]);assert.equal(pool.resolve(reference),-1);assert.deepEqual(new NativeUnitPool(pool.snapshot()).snapshot(),pool.snapshot());}
});
test('a released slot retains stamps until genuine setup and reuse cannot resolve the old Unit reference',()=>{
 const pool=new NativeUnitPool(),slot=pool.allocate(),old=pool.finishSetup(slot);assert.deepEqual(old,{slot:0,stamp:1});pool.release(slot,()=>{});assert.equal(pool.stamp574(slot),1);assert.equal(pool.stamp584(slot),1);assert.equal(pool.allocate(),slot);const replacement=pool.finishSetup(slot);assert.deepEqual(replacement,{slot:0,stamp:2});assert.equal(pool.resolve(old),-1);assert.equal(pool.resolve(replacement),0);assert.throws(()=>pool.release(7,()=>{}),/live Unit/);
 for(const snapshot of[{format:1,stamps574:[1],stamps584:[],free:[]},{format:1,stamps574:[1],stamps584:[1],free:[0,0]},{format:1,stamps574:[1],stamps584:[1],free:[1]}])assert.throws(()=>new NativeUnitPool(snapshot));
});

test('deletion invalidates both Unit references before later cleanup frees the slot',()=>{
 assert.equal(fixture.invalidations.length,240);
 for(const row of fixture.invalidations){const pool=new NativeUnitPool(row.initial),old=pool.reference(row.slot),now=pool.invalidate(row.slot);assert.deepEqual(pool.snapshot(),row.expected);assert.equal(row.inactive65,1);assert.equal(pool.allocated(row.slot),true);assert.equal(pool.resolve(old),-1);assert.equal(pool.resolve(now),row.slot);assert.deepEqual(pool.snapshot().free,row.initial.free);}
});
