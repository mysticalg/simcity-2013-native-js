import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarRoadObstruction} from '../src/car-road-obstruction.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-junction-road-obstruction.json',import.meta.url)));
test('384 complete original junction obstruction queries preserve secondary blockers, actual curve traversal and retained curve ownership',()=>{
 assert.equal(source.cases.length,384);
 for(const[index,row]of source.cases.entries()){
  const r=structuredClone(row.input),actor=r.actor,calls=[],state={distance2a4:r.distance2a4,primary:r.paths,secondary:r.secondary,laneIntervals:r.intervals,
   laneTransitionParameters:r.intervals.map(bounds=>[bounds.oppositeMinimum,bounds.oppositeMaximum])};
  const p={getActor:id=>{calls.push(['actor',id]);assert.ok(r.others[id]);return r.others[id];},
   requiresCurveTransition:path=>{calls.push(['special',path]);return false;},
   buildNodeCurve:(from,side,to,nextSide,record,value,flag)=>{
    assert.equal(value,actor);calls.push(['build',from,side,to,nextSide,flag]);
    const length=30*(1+from+to);return[[0,0,0],[length/3,0,0],[length*2/3,0,0],[length,0,0]];
   }};
  const output={value:99},distance=nativeCarRoadObstruction(state,{agentId:7,previousParameter:r.parameter,previousLane:.5},actor,r.lane,0,r.direction,output,p);
  assert.deepEqual({distance,blocker:output.value,curve:actor.curve,curveSamples:actor.curveSamples,controlByte:actor.controlByte,calls},row.expected,'whole native junction obstruction '+index);
 }
});
