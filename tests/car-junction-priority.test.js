import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarJunctionCanProceed} from '../src/car-junction-priority.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-priority.json',import.meta.url)));
test('junction ticket priority and crossing masks match512 whole original executions',()=>{
 for(const[index,row]of source.cases.entries()){
  const v=structuredClone(row.input),actors=[],lanes=[],state={roadGraph:v.graph,laneIntervals:v.intervals,primary:v.primary.map(queues=>({queues})),secondary:v.secondary.map(queues=>({queues}))};
  const p={getActor(id){actors.push(id);return v.actors[id];},laneAtCachedPath(actor,id,offset){assert.equal(offset,0);lanes.push(id);return v.lanes[id];}};
  const result=nativeCarJunctionCanProceed(state,{agentId:7},v.actors[7],v.path,v.direction,p);
  assert.deepEqual({result,actors,lanes},row.expected,'priority'+index);
 }
});
