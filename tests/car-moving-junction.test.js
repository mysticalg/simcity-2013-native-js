import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarMovingJunction} from '../src/car-moving-junction.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-moving-junction.json',import.meta.url)));
test('moving junction entry and source mode bits match512 unchanged original phases',()=>{
 for(const[index,row]of source.cases.entries()){
  const v=structuredClone(row.input),calls=[],{actor,outputs}=v,state={laneIntervals:v.intervals};
  const p={hasSpecialNodePath(path){calls.push(['special',path]);return v.special;},laneAtCachedPath(a,id,offset){assert.equal(id,7);assert.equal(offset,0);calls.push(['lane',0]);return v.lane;},buildNodeCurve(path,direction,to,side){calls.push(['curve',path,direction,to,side]);return v.newCurve;},acquireOccupancy(){calls.push(['acquire']);},enterJunctionCurve(payload,path,direction,overflow){calls.push(['enter',path,direction,overflow]);Object.assign(payload.outputs,{nextParameter:v.entry.parameter,removeOld:v.entry.removeOld,queueIdentity:v.entry.queueIdentity});}};
  nativeCarMovingJunction(state,{actor,record:{agentId:7},common:{},outputs},v.path,v.direction,p);
  assert.deepEqual({flags:actor.flags,field17c:actor.field17c,curve:actor.curve,curveSamples:actor.curveSamples,outputs},row.expected,'state'+index);assert.deepEqual(calls,row.calls,'calls'+index);
 }
});
