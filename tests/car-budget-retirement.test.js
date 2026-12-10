import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarBudgetPaths,nativeCarRetireOverBudget} from '../src/car-budget-retirement.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-budget-retirement.json',import.meta.url)));
function setup(r){const state={budgetPathCache:new Map(r.cached===null?[]:[[5,[...r.cached]]]),roadGraph:{pathSlots:r.pathSlots},roadRandom:{word:r.seed}},context={directional:r.directional,routeState:{costRecords:r.costs.map(rows=>rows.map(value=>({value})))}};return{state,context};}
test('budget path cache matches384whole original constructors and retained first-per-direction results',()=>{
 assert.equal(fixture.pathCases.length,384);for(const[index,row]of fixture.pathCases.entries()){const{state,context}=setup(row.input),result=nativeCarBudgetPaths(state,5,context);assert.deepEqual(result,row.expected,'native7275a0 '+index);assert.equal(state.budgetPathCache.get(5),result);if(row.input.cached===null)assert.ok(result.length<=2);assert.equal(nativeCarBudgetPaths(state,5,null),result,'retained source cache does not requery incomplete changed tables');}
});
test('capacity-budget attempt matches384whole original RNG/reservation/delivery calls without dropping a carried Sim',()=>{
 assert.equal(fixture.retirementCases.length,384);for(const[index,row]of fixture.retirementCases.entries()){
  const r=row.input,{state,context}=setup(r),actor={flag5c:r.flag5c,reservations:structuredClone(r.reservations)},common={sinkIndex:5},counters=structuredClone(r.counters),calls=[];
  const p={getCommon:id=>{assert.equal(id,7);return common;},getOrCreateActor:id=>{calls.push(['actor',id]);return actor;},contextForSink:(sink,flag)=>{calls.push(['context',sink,flag]);return context;},reservationTarget:key=>{calls.push(['target',key]);return r.targets[key];},reservationCounter:key=>{calls.push(['counter',key]);const row=counters[key];return row&&!row.empty?row:null;},attemptArrival:(value,record,id)=>{assert.equal(value,actor);assert.equal(record,common);calls.push(['arrival',id]);return r.allowed;}};
  const result=nativeCarRetireOverBudget(state,7,p);assert.deepEqual({result,randomWord:state.roadRandom.word,reservations:actor.reservations,counters:Object.fromEntries(Object.entries(counters).map(([key,value])=>[key,value.amount])),calls},row.expected,'native729160 '+index);assert.equal(Object.hasOwn(actor,'resourceBudget'),false,'this source path never invents or debits the ordinary budget field');
 }
});
