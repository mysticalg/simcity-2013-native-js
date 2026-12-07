import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePrepareCarQueueRecord,nativeCarHasUsableRoute} from '../src/car-queue-preparation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-queue-preparation.json',import.meta.url)));

test('record preparation matches 512 full original executions with exact braking horizon, reservation refill and route retirement',()=>{
 assert.equal(fixture.routine,'0072e2c0');assert.equal(fixture.cases.length,512);
 for(const [index,row]of fixture.cases.entries()){
  const input=row.input,calls=[],actor={flags:input.flags,currentSpeed:input.currentSpeed,attribute34:input.attribute34,inverse38:input.inverse38,field16c:input.front,field164:-99,resourceBudget:input.budget,reservations:structuredClone(input.reservations),rows:structuredClone(input.rows)},common={maxSpeed:input.maxSpeed,start:input.start,end:input.end},counter={amount:input.counterAmount},record={agentId:7};
  nativePrepareCarQueueRecord({delta:input.delta,distance2a4:input.distance2a4},record,input.path,input.direction,{
   getActor(id){calls.push(['actor',id]);return input.actorExists?actor:null;},getCommon(id){assert.equal(id,7);return common;},
   reservationCounter(key,path){calls.push(['counter',key,path]);return input.counterExists?counter:null;},reservationLimit(key){calls.push(['capacity',key]);return input.capacity;},
   advanceDestination(value,car,current,path,direction,flag){assert.equal(value,common);assert.equal(car,actor);assert.equal(current,record);calls.push(['advance',path,direction,flag]);if(input.advanceWritesTerminal)actor.rows[0]=[-1,9,0];},
   tryRetire(id){assert.equal(record.agentId,-1);calls.push(['retire',id]);return input.retire;},requestRemoval(id){assert.equal(record.agentId,-1);calls.push(['remove',id]);},
  });
  assert.deepEqual({calls,field164:actor.field164,budget:actor.resourceBudget,agentId:record.agentId,counterAmount:counter.amount,reservations:actor.reservations,rows:actor.rows},row.expected,`native preparation ${index}`);
 }
});

test('complete route predicate matches 48 original cache scans including classification-nine priority over an invalid path',()=>{
 assert.equal(fixture.routePredicate,'0071da90');assert.equal(fixture.predicateCases.length,48);
 for(const row of fixture.predicateCases)assert.equal(nativeCarHasUsableRoute({rows:row.rows}),row.expected);
 const rows=Array.from({length:12},()=>[-1,3,0]);rows[0]=[-1,9,0];assert.equal(nativeCarHasUsableRoute({rows}),true);rows[0][1]=3;rows[1][1]=9;assert.equal(nativeCarHasUsableRoute({rows}),false);
});

test('a missing actor invalidates only its record without consuming common, frame or reservation state',()=>{
 const record={agentId:7,previousParameter:.5,nextParameter:.5};
 nativePrepareCarQueueRecord(undefined,record,0,1,{getActor:id=>{assert.equal(id,7);return null;}});
 assert.deepEqual(record,{agentId:-1,previousParameter:.5,nextParameter:.5});
});
