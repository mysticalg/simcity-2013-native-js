import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePrepareOrdinaryPrivatePedestrianSteering} from '../src/pedestrian-private-steering.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-private-steering.json',import.meta.url)));

test('256 whole original private mode3 steering executions derive forces and timed refresh from actual actor/path state',()=>{
 assert.equal(fixture.cases.length,256);
 for(const [index,row]of fixture.cases.entries()){
  const actor=structuredClone(row.actor),record=structuredClone(row.record),roadRandom={word:row.roadWord},lateralRandom={word:row.lateralWord},lookups=[];
  nativePrepareOrdinaryPrivatePedestrianSteering(row.common,actor,record,row.delta,3,{
   roadRandom,lateralRandom,tuning:row.tuning,
   currentRecord:()=>{lookups.push('currentRecord');return row.currentRecordPresent?record:null;},
  });
  assert.deepEqual({flags:actor.flags,acceleration:[actor.acceleration70,actor.acceleration74],maxSpeed144:actor.maxSpeed144,
   field14c:actor.field14c,lanes:[record.previousLane,record.nextLane],roadWord:roadRandom.word,lateralWord:lateralRandom.word,lookups},
   row.expected,`original private steering ${index}`);
 }
});

test('missing protected tuning or aliased random owners fail before actor, record or RNG writes',()=>{
 const row=fixture.cases.find(row=>row.delta>=.1),actor=structuredClone(row.actor),record=structuredClone(row.record),roadRandom={word:row.roadWord},lateralRandom={word:row.lateralWord};
 for(const owners of [{roadRandom,lateralRandom,tuning:{...row.tuning,lateralJitterScale:undefined}},
  {roadRandom,lateralRandom:roadRandom,tuning:row.tuning}]){
  assert.throws(()=>nativePrepareOrdinaryPrivatePedestrianSteering(row.common,actor,record,row.delta,3,{...owners,currentRecord:()=>record}),/captured tuning/);
  assert.deepEqual(actor,row.actor);assert.deepEqual(record,row.record);
  assert.equal(roadRandom.word,row.roadWord);assert.equal(lateralRandom.word,row.lateralWord);
 }
});
