import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRetargetCarInbound} from '../src/unit-arrival-movement.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-inbound-retarget.json',import.meta.url)));
test('failed-target retargeting matches 256 complete original executions including source fallback, removal and exact cache-word reset',()=>{
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),calls=[],actor={flags:r.flags,currentSpeed:12,controlByte:r.controlByte,resourceBudget:r.budget,sourceReference:[11,19],rows:r.rows},common={candidates:r.candidates,sinkIndex:3},record={agentId:7},p={
   releaseReservations(car,value){assert.equal(car,actor);assert.equal(value,common);calls.push(['release']);car.resourceBudget+=r.refund;},
   contextForSink(sink,flag){calls.push(['context',sink,flag]);return {capacity30:r.capacities[sink]};},
   initializeSink(car,value,id){assert.equal(car,actor);assert.equal(value,common);calls.push(['initialize',value.sinkIndex,id]);car.controlByte^=2;},
   unitForReference:ref=>{calls.push(['unit',ref]);return r.unitExists?{}:null;},
   transactionUnitIndex:(id,offset)=>{calls.push(['transactionSource',id,offset]);return r.fallback;},
   reattachSource(value,id,source){assert.equal(value,common);calls.push(['attach',id,source,value.sinkIndex,record.agentId]);return r.attached&&source>=0;},
   requestRemoval:id=>calls.push(['remove',id]),
  };
  nativeRetargetCarInbound(record,actor,common,p);
  assert.deepEqual({flags:actor.flags,currentSpeed:actor.currentSpeed,controlByte:actor.controlByte,budget:actor.resourceBudget,sinkIndex:common.sinkIndex,agentId:record.agentId,rows:actor.rows,calls},row.expected,`original inbound retarget ${index}`);
 }
});
