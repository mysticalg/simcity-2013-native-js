import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeCarRouteCache} from '../src/car-route-cache.js';
import {nativeCarHasUsableRoute} from '../src/car-queue-preparation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-route-reservations.json',import.meta.url)));
test('real cache entry acquires the original reservations and retains a terminal route without fabricating validity',()=>{
 const source=fixture.cases.find(row=>row.input.budget>0&&!row.input.initialReservations.length&&row.acquire.reservations.length===1&&row.acquire.budget===0),r=structuredClone(source.input),actor={flags:r.flags,controlByte:r.controlByte,resourceBudget:r.budget,reservations:[],curveSamples:Array(10).fill(r.curveLength),field16c:r.front,field1a0:17,rows:Array.from({length:12},()=>[-1,3,0])},common={sinkIndex:5},context={directional:r.directional,searching105:2},counters=structuredClone(r.counters),state={identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,roadGraph:{...r.graph,pathSlots:[0,0]},pathStates:r.pathFlags.map(flags=>({flags})),primary:r.samples.map(samples=>({samples}))};
 const unexpected=()=>{throw Error('A terminal route has no classification or continuation');},providers={contextForSink:()=>context,reservationTarget:key=>r.targets[key],reservationCounter:key=>counters[key]??null,refreshContext(){},sweepContext(){},routeExtension:{getPathProperties:()=>null,getProperty:unexpected,pathNodeAt:(path,direction)=>r.graph.paths[path].nodes[direction],selectRoute:()=>({encoded:-1,controlBit:0}),classifyPath:unexpected,requiresCurveTransition:unexpected,transitionByte:unexpected}};
 const result=nativeInitializeCarRouteCache(state,actor,common,{agentId:7,nextParameter:r.start},r.path,r.direction,1,providers);
 assert.equal(result,false);assert.equal(actor.rows[0][0],r.path*2|r.direction);assert.ok(actor.rows.slice(1).every(row=>row[0]===-1));assert.equal(nativeCarHasUsableRoute(actor),false);
 assert.deepEqual(actor.reservations,source.acquire.reservations);assert.deepEqual(counters,source.acquire.counters);assert.equal(actor.resourceBudget,source.acquire.budget);assert.equal(actor.field1a0,source.acquire.distance);
});
