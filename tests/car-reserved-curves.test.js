import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarReservedDistance} from '../src/car-reserved-distance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-reserved-curves.json',import.meta.url)));
test('384 complete724390 queries retain source node-curve projections, authored roads and exact restoration',()=>{
 assert.equal(fixture.cases.length,384);
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),actor=r.actor,calls=[],context={},state={roadGraph:r.graph,primary:r.samples.map(samples=>({samples})),laneIntervals:r.laneIntervals,pathStates:r.pathFlags.map(flags=>({flags})),pathProfiles:r.styles.map((_,styleIndex)=>({styleIndex})),roadStyles:r.styles,leftHandTraffic:r.leftHandTraffic};
  const p={contextForSink(sink,flag){assert.equal(sink,5);assert.equal(flag,true);calls.push(['context',sink,flag]);return context;},roadCurve:path=>{calls.push(['curve',path]);return r.curves[path];}};
  const distance=nativeCarReservedDistance(state,actor,{sinkIndex:5},{agentId:7,previousParameter:r.parameter,previousLane:r.previousLane},r.targetParameter,r.targetPath,r.targetDirection,0,r.direction,p);
  assert.deepEqual({distance,flags:actor.flags,curve:actor.curve,curveSamples:actor.curveSamples,calls},row.expected,'whole retained curve query '+index);
 }
});
