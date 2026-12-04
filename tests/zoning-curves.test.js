import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {splitNativeZoningCurve,nativeZoningCurveBounds,nativeZoningCurveLength,offsetNativeZoningCurve} from '../src/zoning-curves.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-curves.json',import.meta.url),'utf8'));
test('half splits and stored length bounds match 105 original-instruction math cases',()=>{
  assert.equal(source.cases.length,105);
  for(const [index,row] of source.cases.entries()){
    const before=structuredClone(row.controls);
    assert.deepEqual(splitNativeZoningCurve(row.controls),row.split,'native split '+index);
    const bound=nativeZoningCurveBounds(row.controls);
    assert.equal(Math.fround(bound.estimate),row.estimate,'native estimate '+index);
    assert.equal(bound.error,row.error,'native bound '+index);
    assert.deepEqual(row.controls,before);
  }
});
test('recursive curve lengths retain the native first-return float store and second-return accumulation',()=>{
  for(const [index,row] of source.cases.entries())
    assert.equal(nativeZoningCurveLength(row.controls,row.tolerance),row.length,'native length '+index);
});
test('portable offset matches the instruction-engine references and preserves original Z',()=>{
  for(const [index,row] of source.cases.entries()){
    const result=offsetNativeZoningCurve(row.controls,row.distance);
    assert.deepEqual(result,row.offset,'offset reference '+index);
    if(result)assert.deepEqual(result.map(p=>p[2]),row.controls.map(p=>Math.fround(p[2])));
  }
});
test('degenerate offsets and invalid/refinement-overflow inputs cannot submit nonfinite geometry',()=>{
  const controls=[[0,0,0],[30,0,0],[70,0,0],[100,0,0]];
  assert.equal(nativeZoningCurveLength(Array.from({length:4},()=>[0,0,0])),0);
  assert.equal(offsetNativeZoningCurve(Array.from({length:4},()=>[0,0,0]),12),null);
  assert.throws(()=>nativeZoningCurveLength(controls,0),/tolerance/);
  assert.throws(()=>nativeZoningCurveLength([[0,0,0],[1e38,0,0],[0,1e38,0],[1e38,1e38,0]]),/Nonfinite/);
  assert.throws(()=>splitNativeZoningCurve([[0,0,0]]),/cubic/);
  assert.throws(()=>offsetNativeZoningCurve(controls,NaN),/offset/);
});
