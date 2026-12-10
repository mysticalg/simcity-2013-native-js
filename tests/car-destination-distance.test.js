import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarDestinationDistance} from '../src/car-destination-distance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-destination-distance.json',import.meta.url))),MAX=Math.fround(3.4028234663852886e38);
function setup(input){
 const r=structuredClone(input),calls=[],actor=r.actor,common={sinkIndex:5},record={agentId:7,previousParameter:r.parameter},context={directional:r.directional},state={identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,pathStates:r.pathFlags.map(flags=>({flags})),primary:r.samples.map(samples=>({samples})),laneIntervals:r.laneIntervals,roadGraph:{}};
 const providers={reservationTarget:key=>{calls.push(['target',key]);return r.targets[key];},reservationCounter:key=>r.counters[key]??null,contextForSink(sink,flag){calls.push(['context',sink,flag]);return context;},getCommon:id=>{assert.equal(id,7);return common;},selectRoute(value,request){assert.equal(value,context);calls.push(['select',{...request}]);return{encoded:request.path+1<20?(request.path+1)*2+r.direction:-1};}};
 const traversal={state,common,record,path:0,direction:r.direction,providers};
 return{r,actor,traversal,calls,snapshot:distance=>({distance,controlByte:actor.controlByte,resourceBudget:actor.resourceBudget,reservations:actor.reservations,counters:r.counters,calls})};
}
test('384 moving destination searches compose complete original lane/cache/candidate/reservation bodies',()=>{
 assert.equal(fixture.cases.length,384);let acquired=0,extended=0;
 for(const[index,row]of fixture.cases.entries()){
  const v=setup(row.input),distance=nativeCarDestinationDistance(v.actor,v.traversal);assert.deepEqual(v.snapshot(distance),row.expected,'original destination traversal '+index);
  if(v.actor.reservations.length)acquired++;if(v.calls.some(call=>call[0]==='select'))extended++;
 }
 assert.ok(acquired>0);assert.ok(extended>0);assert.ok(fixture.cases.some(row=>row.expected.distance===MAX));
});
test('missing moving owners fail explicitly and original early guards do not read dormant owners',()=>{
 assert.equal(nativeCarDestinationDistance({flags:0x20000,currentSpeed:5}),MAX);assert.equal(nativeCarDestinationDistance({flags:0,currentSpeed:0}),MAX);
 const v=setup(fixture.cases[0].input);v.actor.flags|=0x400;assert.throws(()=>nativeCarDestinationDistance(v.actor,v.traversal),/curve cursor required/);
 assert.throws(()=>nativeCarDestinationDistance({flags:0,currentSpeed:1}),/moving-road destination traversal required/);
});
test('384 whole original moving searches compose genuine temporary curves, reservations, refunds and source restoration',()=>{
 assert.equal(fixture.temporaryCases.length,384);let releases=0,curves=0,restored=0;
 for(const[index,row]of fixture.temporaryCases.entries()){
  const v=setup(row.input),{r,actor,traversal,calls}=v;traversal.state.roadStyles=r.styles;traversal.state.pathProfiles=r.styles.map((_,styleIndex)=>({styleIndex}));traversal.record.previousLane=r.previousLane;
  traversal.providers.roadCurve=path=>{calls.push(['curve',path]);return r.curves[path];};traversal.providers.notifyRouteChange=(context,path)=>calls.push(['notify',path]);
  const distance=nativeCarDestinationDistance(actor,traversal);
  assert.deepEqual({...v.snapshot(distance),flags:actor.flags,curve:actor.curve,curveSamples:actor.curveSamples},row.expected,'whole original temporary destination '+index);
  if(calls.some(call=>call[0]==='notify'))releases++;if(calls.some(call=>call[0]==='curve'))curves++;if(actor.flags&0x400)restored++;
 }
 assert.ok(curves>0);assert.ok(releases>0);assert.ok(restored>0);
});
