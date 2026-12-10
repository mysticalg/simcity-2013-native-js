import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarDirectedCosts,nativeCarDirectedCost} from '../src/car-directed-cost.js';
import {nativeCarOrdinaryRoadDirection} from '../src/car-road-direction.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-destination-distance.json',import.meta.url)));
function setup(input){
 const r=structuredClone(input),calls=[],actor=r.actor,common={},context={directional:r.directional},state={identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,routeRandom:{word:r.seed},pathStates:r.pathFlags.map(flags=>({flags}))};
 const providers={getActor(id){assert.equal(id,7);calls.push(['actor',id]);return actor;},reservationTarget(key){calls.push(['target',key]);return r.targets[key];},reservationCounter:key=>r.counters[key]??null,
  sourceProperties:id=>{calls.push(['source',id]);return null;},pathProperties:path=>{calls.push(['path',path]);return null;},curve(){throw Error('Dormant spawn-side curve must not be read');},contextDirection(value,path,t,flag){assert.equal(value,context);calls.push(['direction',path,t,flag]);return 2;},
  directedCosts:(value,id,path,t)=>nativeCarDirectedCosts(state,value,id,path,t,providers)};
 return{r,calls,actor,common,context,state,providers};
}
test('384 whole original7278D0 direction bodies compose the real same-actor reservation query pair and tie RNG',()=>{
 assert.equal(fixture.directionCases.length,384);
 for(const[index,row]of fixture.directionCases.entries()){
  const v=setup(row.input),direction=nativeCarOrdinaryRoadDirection(v.state,v.common,7,0,v.r.parameter,v.context,v.providers);
  assert.deepEqual({direction,randomWord:v.state.routeRandom.word,controlByte:v.actor.controlByte,resourceBudget:v.actor.resourceBudget,reservations:v.actor.reservations,counters:v.r.counters,calls:v.calls},row.expected,'original composed direction '+index);
  assert.equal(v.calls.filter(call=>call[0]==='actor').length,1,'one original pure lookup '+index);
 }
});
test('directed costs require an existing actor and preserve the reserve flag rather than allocating a surrogate',()=>{
 const v=setup(fixture.directionCases[0].input);v.providers.getActor=()=>null;
 assert.throws(()=>nativeCarDirectedCosts(v.state,v.context,7,0,.4,v.providers),/not registered/);
 assert.throws(()=>nativeCarDirectedCost(v.state,v.context,7,0,0,.4,1,2,v.providers),/reservation flag/);
});
