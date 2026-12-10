import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCreateCarQueue,nativeCarQueueBackingSnapshot} from '../src/car-queue-backing.js';
import {nativeVehicleCompactQueue} from '../src/vehicle-queue-compaction.js';
import {nativeSortCarRoadQueue} from '../src/car-queue-order.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-queue-backing.json',import.meta.url)));
test('512 complete original compaction/shrink/sort compositions retain exact inactive words',()=>{
 for(const [index,row]of source.cases.entries()){
  const queue=nativeCreateCarQueue(row.input);nativeVehicleCompactQueue(queue);nativeSortCarRoadQueue(queue,row.direction);
  assert.deepEqual([...queue],row.expected.records,'active '+index);assert.deepEqual(nativeCarQueueBackingSnapshot(queue).tail,row.expected.tail,'inactive '+index);assert.equal(queue.pastEndWord,row.expected.pastEndWord,'past end '+index);
  const restored=nativeCreateCarQueue(JSON.parse(JSON.stringify(queue)),nativeCarQueueBackingSnapshot(queue));assert.deepEqual(nativeCarQueueBackingSnapshot(restored),nativeCarQueueBackingSnapshot(queue));assert.equal(restored.pastEndWord,queue.pastEndWord);
 }
});
test('reusing a truncated slot overwrites its five words while retaining the next unused slot',()=>{
 const q=nativeCreateCarQueue([[11,1,2,3,4],[22,2,3,4,5],[33,3,4,5,6]]);q.length=1;assert.equal(q.pastEndWord,22);q.push([44,4,5,6,7]);assert.equal(q.pastEndWord,33);assert.deepEqual(q[1],[44,4,5,6,7]);assert.throws(()=>nativeCreateCarQueue([],{policy:'unknown',tail:[]}),/backing differs/);
});
