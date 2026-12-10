import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeIntegratePedestrianMode3} from '../src/pedestrian-mode3-integration.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-mode3-integration.json',import.meta.url)));

test('mode3 movement matches 512 complete 74c9d0 executions with original endpoint displacement and remaining time',()=>{
 assert.equal(fixture.integrationCases.length,512);
 for(const [index,row]of fixture.integrationCases.entries()){
  const actor=structuredClone(row.actor),record=structuredClone(row.record),calls=[];
  const remaining=nativeIntegratePedestrianMode3(actor,record,0,row.direction,row.delta,{
   length:row.length,width:row.width,profile:row.profile,
   boundary:(current,path,direction)=>{
    assert.equal(current,record);assert.equal(path,0);assert.equal(direction,row.direction);
    calls.push(['boundary',['previousParameter','nextParameter','previousLane','nextLane'].map(key=>record[key])]);
    if(row.removed)record.agentId=-1;
    return row.handled;
   },
   publicOverrun:delta=>calls.push(['publicOverrun',delta]),
   commitPublicPose:delta=>calls.push(['commitPublicPose',delta]),
  });
  assert.equal(remaining,row.expected.remaining,`case ${index} remaining`);
  assert.equal(actor.field12c,row.expected.field12c,`case ${index} boundary flag`);
  assert.equal(record.agentId,row.expected.agentId);
  for(const key of Object.keys(row.expected.record))assert.equal(record[key],row.expected.record[key],`case ${index} ${key}`);
  assert.deepEqual(calls,row.calls,`case ${index} provider order`);
 }
});

test('an old negative queue marker performs no motion or boundary work',()=>{
 const record={agentId:-1};
 assert.equal(nativeIntegratePedestrianMode3(null,record,0,0,1,{}),0);
 assert.deepEqual(record,{agentId:-1});
});
