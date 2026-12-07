import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeReleaseCarRouteReservations} from '../src/car-actor-preparation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-reservation-release.json',import.meta.url)));
test('reservation release matches 161 complete original executions, including missing counters, repeated keys and signed wraparound',()=>{
 assert.equal(fixture.cases.length,161);
 for(const [index,row]of fixture.cases.entries()){
  const actor={reservations:structuredClone(row.input.reservations),resourceBudget:row.input.budget},counters=structuredClone(row.input.counters),calls=[],context={};
  nativeReleaseCarRouteReservations(actor,{sinkIndex:5},{
   contextForSink(sink,flag){calls.push(['context',sink,flag]);return context;},
   reservationCounter(key,path){calls.push(['counter',key,path]);return counters.find(counter=>counter.key===key&&counter.encodedPath===path)??null;},
   notifyRouteChange(ctx,path){assert.equal(ctx,context);calls.push(['notify',path]);},
  });
  assert.deepEqual({budget:actor.resourceBudget,count:actor.reservations.length,counters,calls},row.expected,'original release '+index);
 }
});
test('releasing an already empty reservation vector performs no context or map work',()=>{
 const unexpected=()=>{throw Error('Empty native vector has no consumers');},actor={reservations:[],resourceBudget:7};
 nativeReleaseCarRouteReservations(actor,{sinkIndex:5},{contextForSink:unexpected,reservationCounter:unexpected,notifyRouteChange:unexpected});
 assert.equal(actor.resourceBudget,7);
});
