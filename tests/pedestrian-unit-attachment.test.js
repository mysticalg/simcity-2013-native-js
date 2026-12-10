import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeAttachPedestrianUnitPath,nativeInsertPedestrianUnitQueue}from'../src/pedestrian-unit-attachment.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-unit-attachment.json'));
test('genuine walker outbound private selection/curve/queue matches64 whole749950 executions including original RNG state',()=>{
 assert.equal(fixture.cases.length,64);
 for(const row of fixture.cases){const state={roadStyles:Array.from({length:5},()=>({})),roadRandom:{word:row.seed}},source={pathRows:Array.from({length:6},()=>({queues:[[],[]],ownerType:-1}))},actor={field158:row.cachedNode,sourceReference:[7,19]},common={queueIdentity:-1},lookups=[];
  const attached=nativeAttachPedestrianUnitPath(state,row.kind,row.graph,0,source,actor,1,row.prepare,{unitForReference:reference=>{lookups.push(reference.slice());return row.unitPresent?{frame:{}}:null;},getCommon:()=>common});
  assert.equal(attached,row.expected.attached);assert.equal(actor.field158,row.expected.selectedNode);assert.equal(common.queueIdentity,row.expected.queueIdentity);if(attached)assert.deepEqual(actor.curve04,row.expected.curve);assert.deepEqual(source.pathRows.map(row=>row.ownerType),row.expected.ownerTypes);assert.deepEqual(source.pathRows.map(row=>row.queues),row.expected.queues);assert.equal(state.roadRandom.word,row.expected.randomWord);assert.deepEqual(lookups,row.lookups);
 }
});
test('pedestrian private lower-bound insertion retains canonical rows and copies new records',()=>{
 const bits=n=>{const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,n,true);return v.getUint32(0,true);};
 for(const direction of[0,1]){const old=[bits(.5),bits(.5),0,0,1],record=[bits(.5),bits(.5),0,0,2],queue=[old];assert.equal(nativeInsertPedestrianUnitQueue(queue,record,direction),0);assert.equal(queue[1],old);assert.notEqual(queue[0],record);record[4]=7;assert.equal(queue[0][4],2);}
});
