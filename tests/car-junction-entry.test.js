import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarEnterJunctionCurve} from '../src/car-junction-entry.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-entry.json',import.meta.url)));
test('ordinary curve entry matches256 complete original executions and owner call order',()=>{
 for(const[index,row]of source.cases.entries()){
  const v=structuredClone(row.input),calls=[],{actor,record,outputs}=v,state={laneIntervals:v.intervals,primary:v.samples.map(samples=>({samples}))};
  const p={hasSpecialNodePath(path){calls.push(['special',path]);return false;},acquireReservations(a,common,id,start,path,direction){assert.equal(a,actor);calls.push(['acquire',id,start,path,direction]);},enqueueSecondary(path,direction,r,a){assert.equal(a,actor);calls.push(['enqueue',path,direction,r.previousParameter,r.nextParameter]);return v.insert;},exitCurve({overflow}){calls.push(['exit',overflow]);}};
  nativeCarEnterJunctionCurve(state,{record,actor,common:{},outputs},v.path,v.direction,v.overflow,p);
  assert.deepEqual({flags:actor.flags,field178:actor.field178,record,outputs},row.expected,'state'+index);assert.deepEqual(calls,row.calls,'owner order'+index);
 }
});
