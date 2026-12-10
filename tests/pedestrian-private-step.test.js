import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeStepPrivatePedestrianMode3} from '../src/pedestrian-private-step.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-private-step.json',import.meta.url)));

test('128 original private mode3 steps preserve genuine steering, movement, consumed-time velocity order and cursor state',()=>{
 assert.equal(fixture.cases.length,128);
 for(const [index,row]of fixture.cases.entries()){
  const actor={...structuredClone(row.actor),encodedPath88:row.direction},record=structuredClone(row.record),calls=[],common={};
  const remaining=nativeStepPrivatePedestrianMode3(common,actor,row.delta,{
   currentRecord(actual){assert.equal(actual,actor);calls.push(['record']);return record;},
   motionMode(actual){assert.equal(actual,actor);calls.push(['mode']);return 3;},
   prepareSteering(actualCommon,actualActor,actualRecord,delta,mode){
    assert.equal(actualCommon,common);assert.equal(actualActor,actor);assert.equal(actualRecord,record);
    calls.push(['steering',delta,mode]);[actor.acceleration70,actor.acceleration74]=row.steering;
   },
   integrationOwners:()=>({length:row.length,width:row.width,profile:row.profile,
    boundary:current=>{
     calls.push(['boundary',['previousParameter','nextParameter','previousLane','nextLane'].map(key=>current[key])]);
     if(row.removed)record.agentId=-1;
     return row.handled;
    },
    publicOverrun:delta=>calls.push(['publicOverrun',delta]),commitPublicPose:delta=>calls.push(['commitPublicPose',delta]),
   }),
  });
  assert.equal(remaining,row.expected.remaining,`case ${index} remaining`);
  assert.equal(actor.field12c,row.expected.field12c,`case ${index} flag`);
  assert.equal(record.agentId,row.expected.agentId);
  assert.deepEqual([actor.velocity78,actor.velocity7c],row.expected.velocity,`case ${index} velocity`);
  assert.deepEqual([actor.acceleration70,actor.acceleration74],row.expected.acceleration);
  for(const key of Object.keys(row.expected.record))assert.equal(record[key],row.expected.record[key],`case ${index} ${key}`);
  assert.deepEqual(calls,row.calls,`case ${index} call order`);
 }
});

test('missing force owners fail before an owned record or actor changes',()=>{
 const row=fixture.cases[1],actor=structuredClone(row.actor),record=structuredClone(row.record);
 assert.throws(()=>nativeStepPrivatePedestrianMode3({},actor,.1,{currentRecord:()=>record}),/steering owners/);
 assert.deepEqual(actor,row.actor);assert.deepEqual(record,row.record);
});
