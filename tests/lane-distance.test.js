import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeLaneDistanceAt,nativeLaneParameterAt,nativeLaneAdvance,NATIVE_LANE_DISTANCE_SAMPLES,NATIVE_LANE_PARAMETER_STEP}from'../src/lane-distance.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-lane-distance.json',import.meta.url)));
test('lane distance, inverse and travel cursor match 256 complete original routine executions',()=>{
 assert.deepEqual(source.routines,['006c4f50','006c5060']);assert.equal(source.sampleCount,NATIVE_LANE_DISTANCE_SAMPLES);assert.equal(source.parameterStep.value,NATIVE_LANE_PARAMETER_STEP);assert.equal(source.cases.length,256);
 for(const[index,{input,expected}]of source.cases.entries()){
  assert.equal(nativeLaneDistanceAt(input.table,input.parameter,input.direction),expected.distance,`native distance ${index}`);
  assert.deepEqual(nativeLaneParameterAt(input.table,input.inverseDistance,input.direction),expected.inverse,`native inverse ${index}`);
  assert.deepEqual(nativeLaneAdvance(input.table,input),expected.advance,`native advance ${index}`);
 }
});
test('native cursor preserves reverse travel, strict road-end overflow and flat/null-table behavior',()=>{
 const table=Array.from({length:10},(_,i)=>(i+1)*10);
 assert.deepEqual(nativeLaneAdvance(table,{parameter:1,direction:1,travel:25}),{parameter:Math.fround(.75),overflow:0});
 assert.deepEqual(nativeLaneParameterAt(table,100),{parameter:1,overflow:0});assert.deepEqual(nativeLaneParameterAt(table,101),{parameter:1,overflow:1});assert.deepEqual(nativeLaneParameterAt(table,-2,1),{parameter:1,overflow:2});
 assert.deepEqual(nativeLaneParameterAt(Array(10).fill(0),0),{parameter:1,overflow:0});assert.deepEqual(nativeLaneParameterAt(null,400,1),{parameter:0,overflow:0});
});
test('the eight-sample frontage representation and malformed lane tables cannot silently substitute for vehicle state',()=>{
 const table=Array.from({length:10},(_,i)=>(i+1)*10),before=[...table];assert.throws(()=>nativeLaneDistanceAt(table.slice(0,8),.5),/ten-sample/);assert.throws(()=>nativeLaneParameterAt([0,5,4,6,7,8,9,10,11,12],2),/Unordered/);assert.throws(()=>nativeLaneAdvance(table,{parameter:.2,direction:0,travel:-1}),/travel/);assert.deepEqual(table,before);
});
