import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeRemovePrivatePedestrianQueue}from'../src/pedestrian-queue-removal.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-queue-removal.json',import.meta.url)));
test('256 whole actual walker private removals preserve first-match markers, source stamps and no-op reservation behavior',()=>{
 assert.equal(fixture.cases.length,256);assert.equal(fixture.vtable,'00d26db4');
 for(const row of fixture.cases){const input=row.input,actor=input.actorExists?{sourceReference:[...input.sourceReference]}:null,common={sinkIndex:input.sinkIndex},source={pathRows:input.queues.map(queues=>({queues:queues.map(ids=>ids.map(id=>[0,0,0,0,id<0?0xffffffff:id]))}))},state={sourceStates:new Map(input.sourceExists?[[11,source]]:[])};
  const result=nativeRemovePrivatePedestrianQueue(state,7,input.queueIdentity,{getCommon:()=>common,getActor:()=>actor,unitReferenceIndex:()=>input.unitIndex});
  const actual={result,queues:source.pathRows.map(path=>path.queues.map(queue=>queue.map(raw=>raw[4]|0))),sourceReference:actor?.sourceReference??input.sourceReference};assert.deepEqual(actual,row.expected);
 }
});
