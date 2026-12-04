import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRoadCurveFrame,nativeZoningRoadProjection} from '../src/zoning-road-projection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-projection.json',import.meta.url),'utf8'));
test('cubic points and frames match 183 native executions, including slopes, curves and degenerate paths',()=>{
  assert.equal(source.codeSha256,'d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39');
  assert.equal(source.cases.length,183);
  for(const [index,row] of source.cases.entries()){
    const frame=nativeRoadCurveFrame(row.input.controls,row.clampedParameter);
    assert.deepEqual([...frame.point,...frame.lateral,...frame.tangent,...frame.normal],row.frame,'native frame '+index);
  }
});
test('road-side projection matches the captured picker for the same supplied road hit and cubic',()=>{
  for(const [index,row] of source.cases.entries()){
    const before=structuredClone(row.input),actual=nativeZoningRoadProjection(row.input);
    assert.deepEqual(actual,row.expected===null?null:{x:row.expected[0],y:row.expected[1],parameter:row.clampedParameter},'native projection '+index);
    assert.deepEqual(row.input,before);
  }
});
test('native caller clamps endpoints and offsets both sides by half the recovered field plus margin',()=>{
  const controls=[[0,0,0],[100/3,0,0],[200/3,0,0],[100,0,0]];
  const input={controls,parameter:.5,field0c:12};
  assert.deepEqual(nativeZoningRoadProjection({...input,point:[50,30,0]}),{x:50,y:6.5,parameter:.5});
  assert.deepEqual(nativeZoningRoadProjection({...input,point:[50,-30,0]}),{x:50,y:-6.5,parameter:.5});
  assert.deepEqual(nativeZoningRoadProjection({...input,point:[50,0,0]}),{x:50,y:-6.5,parameter:.5});
  const start=nativeZoningRoadProjection({...input,parameter:0,point:[0,20,0]});
  assert.equal(start.parameter,Math.fround(.001));assert.ok(start.x>0);
  const end=nativeZoningRoadProjection({...input,parameter:1,point:[100,20,0]});
  assert.equal(end.parameter,Math.fround(.999));assert.ok(end.x<100);
});
test('degenerate projections refuse nonfinite index queries and malformed inputs fail explicitly',()=>{
  const input={controls:Array.from({length:4},()=>[0,0,0]),parameter:.5,field0c:12,point:[0,1,0]};
  assert.equal(nativeZoningRoadProjection(input),null);
  for(const patch of [{point:[0,1]},{point:[0,NaN,0]},{field0c:Infinity},{parameter:NaN},{controls:[[0,0,0]]}])
    assert.throws(()=>nativeZoningRoadProjection({...input,...patch}),/native|finite/);
});
