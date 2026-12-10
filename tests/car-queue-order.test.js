import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSortCarRoadQueue,nativeHeapSortCarRoadQueue} from '../src/car-queue-order.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-queue-order.json',import.meta.url)));
test('road queue ordering and heap fallback preserve native tied-actor permutations in416whole executions',()=>{
 assert.equal(fixture.cases.length,416);for(const[index,row]of fixture.cases.entries()){const storage=structuredClone(row.input),addresses=storage.slice();(row.mode==='sort'?nativeSortCarRoadQueue:nativeHeapSortCarRoadQueue)(storage,row.direction);assert.deepEqual(storage,row.expected,'native queue order '+index);for(let i=0;i<storage.length;i++)assert.equal(storage[i],addresses[i]);}
});
