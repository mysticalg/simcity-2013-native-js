import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeCommitAttachedPedestrianPose,nativeFindPedestrianAttachedRecord}from'../src/pedestrian-attached-pose.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-attached-pose.json'));
test('initial attached walker pose matches192 whole742420/741ce0 executions with native x87 lateral offset',()=>{
 assert.equal(fixture.cases.length,192);for(const row of fixture.cases){const common=structuredClone(row.common),record=row.record?{...row.record}:null;assert.equal(nativeCommitAttachedPedestrianPose(common,row.actor,record,fixture.graph,row.direction,row.bindings),record!==null);assert.deepEqual(common.position,row.expected.position);assert.deepEqual(common.direction,row.expected.direction);assert.deepEqual(record,row.record);}
});
test('attached private lookup preserves original directional duplicate selection and raw backing storage',()=>{
 const first=[0,0,0,0,7],last=[1,1,1,1,7],source={pathRows:[{queues:[[first,last],[first,last]]}]};assert.equal(nativeFindPedestrianAttachedRecord(source,{queueIdentity:0},7),last);assert.equal(nativeFindPedestrianAttachedRecord(source,{queueIdentity:1},7),first);assert.equal(nativeFindPedestrianAttachedRecord(source,{queueIdentity:1},8),null);
});
