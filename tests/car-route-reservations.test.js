import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarMatchReservationCandidate,nativeCarReserveOnRoad,nativeCarAcquireRouteReservations} from '../src/car-route-reservations.js';
import {nativeReleaseCarRouteReservations} from '../src/car-actor-preparation.js';
import {nativeAttemptCarArrival} from '../src/car-arrival.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-route-reservations.json',import.meta.url)));
function setup(input){
 const r=structuredClone(input),calls=[],actor={flags:r.flags,controlByte:r.controlByte,resourceBudget:r.budget,reservations:r.initialReservations,curveSamples:Array(10).fill(r.curveLength),field16c:r.front,field1a0:17},context={directional:r.directional,searching105:2},counters=new Map(Object.entries(r.counters).map(([key,value])=>[Number(key),value]));
 const state={identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,pathStates:r.pathFlags.map(flags=>({flags})),primary:r.samples.map(samples=>({samples})),roadGraph:r.graph},common={sinkIndex:5};
 for(const [key,target]of Object.entries(r.targets)){target.unitIndex=Number(key)+10;target.ruleIndex=Number(key)+20;}
 const providers={reservationTarget(key){calls.push(['target',key]);return r.targets[key];},reservationCounter:key=>counters.get(key)??null,contextForSink(sink,flag){calls.push(['context',sink,flag]);return context;},refreshContext(value){assert.equal(value,context);calls.push(['refresh',value.searching105]);},sweepContext(value,budget){assert.equal(value,context);calls.push(['sweep',budget,value.searching105]);}};
 const snapshot=()=>({controlByte:actor.controlByte,budget:actor.resourceBudget,distance:actor.field1a0,searching:context.searching105,reservations:actor.reservations,counters:Object.fromEntries(counters),calls});
 return {r,state,common,actor,context,counters,providers,snapshot,calls};
}
test('candidate interval, handedness, control-byte changes and capacity checks match 384 complete original executions',()=>{
 assert.equal(fixture.cases.length,384);
 for(const [index,row]of fixture.cases.entries()){const {r,state,actor,providers,snapshot}=setup(row.input),out={key:88,parameter:.125};const result=nativeCarMatchReservationCandidate(state,actor,r.candidate,r.start,r.end,r.direction,r.allowBoth,r.opposite,out,providers);assert.deepEqual({result,key:out.key,parameter:out.parameter,state:snapshot()},row.match,`original candidate ${index}`);}
});
test('directional destination scans and actual reservation budget/counters match 384 complete original executions',()=>{
 for(const [index,row]of fixture.cases.entries()){const {r,state,context,actor,providers,snapshot}=setup(row.input);const result=nativeCarReserveOnRoad(state,context,actor,r.path,r.direction,r.start,r.end,r.reserve,providers);assert.deepEqual({result,state:snapshot()},row.road,`original road reservation ${index}`);}
});
test('cache-entry reservation acquisition, authored continuation, refunds and context sweeps match 384 original executions',()=>{
 let refreshed=0;
 for(const [index,row]of fixture.cases.entries()){const {r,state,common,actor,providers,snapshot}=setup(row.input);nativeCarAcquireRouteReservations(state,actor,common,7,r.start,r.path,r.direction,providers);assert.deepEqual(snapshot(),row.acquire,`original acquisition ${index}`);if(row.acquire.calls.some(call=>call[0]==='refresh'))refreshed++;}
 assert.ok(fixture.cases.some(row=>row.acquire.reservations.length>row.input.initialReservations.length));assert.ok(refreshed>0);
});
test('unwritten initial curve length affects only the deferred distance, not original reservation selection or accounting',()=>{
 for(const[index,row]of fixture.cases.entries()){
  const{r,state,common,actor,providers,snapshot}=setup(row.input);actor.curveSamples=Array(10).fill(null);
  const writes=!(r.path===-1||r.initialReservations.length||r.budget===0);nativeCarAcquireRouteReservations(state,actor,common,7,r.start,r.path,r.direction,providers);
  const actual=snapshot(),expected=structuredClone(row.acquire);assert.equal(actual.distance,writes?null:17,'unknown distance '+index);delete actual.distance;delete expected.distance;assert.deepEqual(actual,expected,'original independent selection/accounting '+index);
 }
});
test('actual acquired reservations continue through 110 original eligibility, release and arrival control executions',()=>{
 assert.equal(fixture.arrivals.length,110);let delivered=0,rejected=0;
 for(const [index,row]of fixture.arrivals.entries()){
  const {r,state,common,actor,context,providers,snapshot,calls}=setup(row.input);
  nativeCarAcquireRouteReservations(state,actor,common,7,r.start,r.path,r.direction,providers);actor.flags=r.arrivalFlags;calls.length=0;assert.deepEqual(snapshot(),row.initial);
  const result=nativeAttemptCarArrival(actor,common,7,{...providers,
   canDeliver:(id,unit,rule)=>{calls.push(['canDeliver',id,unit,rule]);return r.canDeliver;},
   notifyRouteChange:(value,path)=>{assert.equal(value,context);calls.push(['notify',path]);if(r.mutateTarget)for(const [key,target]of Object.entries(r.targets)){target.unitIndex=Number(key)+1000;target.ruleIndex=Number(key)+2000;}},
   releaseCurve:car=>{assert.equal(car,actor);calls.push(['releaseCurve']);},
   deliver:(id,unit,rule)=>calls.push(['deliver',id,unit,rule,actor.flags,actor.resourceBudget,actor.reservations.length]),
  });
  assert.deepEqual({result,flags:actor.flags,state:snapshot()},row.expected,`original arrival ${index}`);if(result)delivered++;else rejected++;
 }
 assert.ok(delivered>0);assert.ok(rejected>0);
});
test('acquired reservations refund the same key-owned counter across roads and restore the carried budget',()=>{
 const row=fixture.cases.find(row=>!row.input.initialReservations.length&&row.acquire.reservations.length>1),{r,state,common,actor,providers,counters}=setup(row.input),before=structuredClone(Object.fromEntries(counters));
 nativeCarAcquireRouteReservations(state,actor,common,7,r.start,r.path,r.direction,providers);
 const acquired=actor.reservations.reduce((sum,record)=>sum+record.amount,0);assert.equal(actor.resourceBudget+acquired,r.budget);
 const notifications=[];nativeReleaseCarRouteReservations(actor,common,{...providers,notifyRouteChange:(value,path)=>{assert.ok(value);notifications.push(path);}});
 assert.equal(actor.resourceBudget,r.budget);assert.equal(actor.reservations.length,0);assert.deepEqual(Object.fromEntries(counters),before);assert.ok(notifications.length>1);
});
