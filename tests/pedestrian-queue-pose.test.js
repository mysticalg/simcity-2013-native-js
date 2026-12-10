import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeCommitPedestrianQueuePose}from'../src/pedestrian-queue-pose.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-queue-pose.json'));
test('walker public/private pose, slope fallback, heading targets and cursor commit match384 whole native741e40 executions',()=>{
 assert.equal(fixture.cases.length,384);
 for(const row of fixture.cases){const common=structuredClone(row.common),record={...row.record};assert.equal(nativeCommitPedestrianQueuePose(common,row.actor,record,row.controls,row.direction,row.bindings),true);assert.deepEqual(common.position,row.expected.position);assert.deepEqual(common.direction,row.expected.direction);assert.deepEqual([record.previousParameter,record.nextParameter,record.previousLane,record.nextLane],row.expected.cursor);}
});
test('retired walker queue entries cannot move a common record or mutate previous cursors',()=>{
 const row=fixture.cases[0],common=structuredClone(row.common),record={...row.record,agentId:-1};assert.equal(nativeCommitPedestrianQueuePose(common,null,record,null,0),false);assert.deepEqual(common,row.common);assert.equal(record.previousParameter,row.record.previousParameter);
});
