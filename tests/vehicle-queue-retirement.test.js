import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleRetireQueueEntries} from '../src/vehicle-queue-retirement.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-queue-retirement.json',import.meta.url)));
test('96 full original queue retirement executions preserve draw order, temporary markers and failed-removal restoration',()=>{
 assert.equal(source.cases.length,96);
 for(const {input,expected} of source.cases){
  const records=structuredClone(input.records),events=[];let cursor=0;
  const removed=nativeVehicleRetireQueueEntries(records,input.attempts,{
   drawIndex(count){const index=input.draws[cursor++];events.push({method:'draw',count,index});return index;},
   removeAgent(identity){events.push({method:'remove',identity,markers:records.map(row=>row[4])});return input.accepted.includes(identity);}
  });
  assert.deepEqual({removed,records,events},expected);
 }
});
