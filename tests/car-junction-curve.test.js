import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarJunctionCurve,nativeWriteCarJunctionCurve} from '../src/car-junction-curve.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-curve.json',import.meta.url)));
test('512 complete original turn curves preserve canonical/temporary output, every direction and source cubic arithmetic',()=>{
 assert.equal(fixture.cases.length,512);
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),calls=[],actor={laneBytes:[0,0,r.lane],laneBias:r.laneBias,curve:Array.from({length:4},(_,j)=>[9+j,8+j,7+j])},state={leftHandTraffic:r.leftHandTraffic,pathProfiles:[{styleIndex:0},{styleIndex:1}],roadStyles:r.styles,laneIntervals:r.intervals};
  const p={roadCurve(path){calls.push(['curve',path]);return r.curves[path];},laneAtCachedPath(value,id,index){assert.equal(value,actor);calls.push(['lane',id,index]);return r.nextLane;}};
  const fn=r.writeActor?nativeWriteCarJunctionCurve:nativeCarJunctionCurve,curve=fn(state,r.fromPath,r.fromDirection,r.toPath,r.toDirection,{agentId:7,previousLane:r.previousLane},actor,p);
  assert.deepEqual({curve,actorCurve:actor.curve,calls},row.expected,'whole original junction curve '+index);
  assert.equal(Object.hasOwn(actor,'curveSamples'),false,'source sample table is a separate caller write '+index);
 }
});
