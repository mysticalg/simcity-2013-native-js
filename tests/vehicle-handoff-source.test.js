import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),handler=json('../assets/rules/vehicle-handler-source.json');
test('lane selection, queue insertion and composed multi-road handoff retain the verified original call bindings',()=>{
 const handoff=handler.roadHandoff;
 for(const[file,key]of[['native-vehicle-lane-choice.json','laneChoice'],['native-vehicle-queue-insert.json','queueInsertion'],['native-vehicle-road-handoff.json','function'],['native-vehicle-multi-road-handoff.json','function']]){const fixture=json('./fixtures/'+file);assert.equal(fixture.sourceCodeSha256,handler.sourceCodeSha256);assert.equal(fixture.routine,handoff[key]);}
 assert.deepEqual(handoff.cache,{offset:0x9c,rows:12,rowBytes:4,pathWordBytes:2,transitionByteOffset:3});assert.equal(handoff.queueRecordBytes,20);assert.equal(handoff.callSites['0072e570'],handoff.laneChoice);assert.equal(handoff.callSites['0072e69a'],handoff.queueInsertion);assert.equal(handoff.callSites['0072e5df'],handoff.advanceFurther);assert.equal(handoff.callSites['0072ae5c'],handoff.queueInsertion);assert.equal(handoff.callSites['0072ad40'],handoff.cachedPathLookup);assert.equal(handoff.callSites['0072ade8'],handoff.curveTransition);
});
