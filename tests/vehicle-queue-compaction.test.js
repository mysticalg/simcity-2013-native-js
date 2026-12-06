import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleCompactQueue} from '../src/vehicle-queue-compaction.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-queue-compaction.json',import.meta.url)));
test('192 complete original stable queue compactions preserve raw words, retained order and destination slots',()=>{
 assert.equal(source.cases.length,192);assert.deepEqual(source.providerBoundaries,[]);
 for(const row of source.cases){
  const records=structuredClone(row.input),slots=[...records];
  nativeVehicleCompactQueue(records);assert.deepEqual(records,row.expected);
  for(let i=0;i<records.length;i++)assert.equal(records[i],slots[i]);
 }
});
test('invalid storage is rejected before a valid earlier slot is overwritten',()=>{
 const records=[[0,0,0,0,0xffffffff],[1,2,3,4,7],[5,6]];
 const before=structuredClone(records);assert.throws(()=>nativeVehicleCompactQueue(records),/five-word/);assert.deepEqual(records,before);
});
