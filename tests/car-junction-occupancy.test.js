import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarAcquireJunctionOccupancy,nativeCarReleaseJunctionOccupancy} from '../src/car-junction-occupancy.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-occupancy.json',import.meta.url)));
test('actual junction acquisition/release and incident counts match 192 complete original pairs',()=>{
 for(const [index,row]of source.cases.entries()){
  const value=structuredClone(row.input),actor={...value.actor,field1c8:-1,field1ca:-1},manager={nodes:new Map(Object.entries(value.nodes).map(([key,record])=>[Number(key),record]))},state={roadGraph:{paths:value.paths,pathSlots:[0,0,0,0]}};
  const snapshot=()=>({flags:actor.flags,field1c8:actor.field1c8,field1ca:actor.field1ca,nodes:Object.fromEntries(manager.nodes)});
  nativeCarAcquireJunctionOccupancy(state,actor,manager);assert.deepEqual(snapshot(),row.acquired,'original acquisition '+index);
  state.roadGraph.pathSlots=value.releaseSlots;nativeCarReleaseJunctionOccupancy(state,actor,manager);assert.deepEqual(snapshot(),row.released,'original release '+index);
 }
});
