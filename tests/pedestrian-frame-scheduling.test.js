import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeConstructPedestrianFrameScheduling,nativeSelectPedestrianSchedulingMode,nativeUpdatePedestrianQueueBudget,nativePedestrianSchedulingRuntime}from'../src/pedestrian-frame-scheduling.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-frame-scheduling.json',import.meta.url)));
test('source736a90/739c80 scheduling matches512 complete original two-phase compositions',()=>{
 assert.equal(fixture.cases.length,512);
 for(const[i,row]of fixture.cases.entries()){
  const state=structuredClone(row.input);nativeSelectPedestrianSchedulingMode(state,row.budget,row.runtime);nativeUpdatePedestrianQueueBudget(state,row.budget,row.runtime);
  for(const key of Object.keys(row.expected))assert.equal(state[key],row.expected[key],i+'/'+key);
 }
});
test('actual captured default scheduling keeps original mode1 and native fresh budget words',()=>{
 const state=nativeConstructPedestrianFrameScheduling();assert.equal(state.queueLimit220,100);assert.equal(state.tolerance224,Math.fround(.05));
 assert.equal(nativePedestrianSchedulingRuntime.forceFull,2);assert.equal(nativeSelectPedestrianSchedulingMode(state,.01),1);
});
