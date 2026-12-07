import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativePedestrianCurveSample}from'../src/pedestrian-curve.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-curve.json'));
test('pedestrian cubic position/derivative and endpoint extrapolation match512 whole original737ef0 executions',()=>{
 assert.equal(fixture.routine,'00737ef0');assert.equal(fixture.cases.length,512);for(const row of fixture.cases)assert.deepEqual(nativePedestrianCurveSample(row.controls,row.parameter),{point:row.point,derivative:row.derivative});
});
