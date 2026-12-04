import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeLaneCurveSamples,nativeLaneAdvance}from'../src/lane-distance.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-lane-curve-samples.json',import.meta.url)));
test('ten-sample travel tables match 192 complete original curve sampler executions without hooks',()=>{assert.equal(source.routine,'006c68e0');assert.equal(source.pointRoutine,'006243d0');assert.equal(source.cases.length,192);for(const[index,row]of source.cases.entries())assert.deepEqual(nativeLaneCurveSamples(row.controls),row.expected,`original lane sample table ${index}`);});
test('the table builder and distance lookups are bound to the original Vehicle lane update',()=>{
 const handler=JSON.parse(readFileSync(new URL('../assets/rules/vehicle-handler-source.json',import.meta.url))),lane=handler.laneDistance;assert.equal(handler.sourceCodeSha256,source.sourceCodeSha256);assert.equal(lane.curveTableBuilder,source.routine);assert.equal(lane.curvePoint,source.pointRoutine);assert.equal(lane.sampleCount,10);assert.equal(lane.parameterStep.value,Math.fround(.1));assert.equal(lane.callSites['0073452c'],'006c6810');assert.equal(lane.callSites['0073454f'],'006c6860');assert.equal(lane.callSites['006c6843'],lane.distanceLookup);assert.equal(lane.callSites['006c6894'],lane.inverseLookup);
});
test('original curve sampling retains curved/slope length, degenerate endpoint behavior and caller controls',()=>{
 const controls=[[0,0,0],[0,100,0],[100,100,0],[100,0,0]],before=structuredClone(controls),samples=nativeLaneCurveSamples(controls);assert.ok(samples[9]>190&&samples[9]<200);assert.equal(samples.length,10);assert.ok(samples.every((n,i)=>!i||n>=samples[i-1]));assert.deepEqual(controls,before);
 assert.deepEqual(nativeLaneAdvance(samples,{parameter:1,direction:1,travel:samples[9]+10}),{parameter:0,overflow:10});
 assert.deepEqual(nativeLaneCurveSamples([[0,0,0],[0,0,0],[0,0,0],[0,0,0]]),Array(10).fill(0));
 assert.deepEqual(nativeLaneCurveSamples([[1,2,3],[1,2,3],[1,2,3],[1,2,3]]),source.cases[1].expected);
 assert.throws(()=>nativeLaneCurveSamples([[0,0,0]]),/Invalid/);
});
