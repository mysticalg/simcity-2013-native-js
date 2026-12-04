import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeJunctionCorners,nativeStraightRoadCurve,nativeRoadCurveDerivative,nativeOffsetRoadCurvePoint} from '../src/road-junction-corners.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-junction-corners.json',import.meta.url),'utf8'));
test('junction straight cubics, independent derivatives and point offsets match original instructions',()=>{
  for(const [i,row] of source.helpers.entries()){
    assert.deepEqual(nativeStraightRoadCurve(row.curve[0],row.curve[3]),row.straight,'straight '+i);
    assert.deepEqual(nativeRoadCurveDerivative(row.curve,row.parameter),row.derivative,'derivative '+i);
    assert.deepEqual(nativeOffsetRoadCurvePoint(row.curve,row.parameter,row.distance),row.offsetPoint,'point offset '+i);
  }
});
test('complete corner builder retains original points, trim parameters, piece indices and extensions',()=>{
  assert.equal(source.corners.length,132);
  for(const [i,row] of source.corners.entries())assert.deepEqual(nativeJunctionCorners(row.input,row.options),row.expected,'native junction corner '+i);
});
test('default mathematical safeguards retain finite corners without changing supplied road storage',()=>{
  for(const [i,row] of source.corners.entries()){
    const before=JSON.stringify(row),result=nativeJunctionCorners(row.input,{...row.options,repairKnownDefects:true});
    assert.ok(result.points.every(p=>p.every(Number.isFinite)),i);assert.equal(JSON.stringify(row),before,'source storage '+i);
    if(result.limits)for(const limit of result.limits)for(const side of [limit.first,limit.second]){assert.ok(side.parameter>=-1&&side.parameter<=1,i);assert.ok(side.piece>=0&&side.piece<=4,i);assert.ok(Number.isFinite(side.extension),i);}
  }
});
test('reference cases exercise source search, orientation rejection, opposite fast path and fallback',()=>{
  for(const key of ['intersectionSearches','rejectedFirst','rejectedSecond','oppositeFastPaths','fallbacks','acceptedSearches'])assert.ok(source.corners.some(row=>row.trace[key]>0),key);
  assert.ok(source.corners.some(row=>row.expected.limits?.some(l=>l.first.piece===4||l.second.piece===4)),'extension search');
  assert.ok(source.corners.some(row=>row.expected.limits===null),'optional metadata');
});
test('corner inputs refuse missing source constants or storage and return no corners for zero slots',()=>{
  const row=source.corners[0];assert.deepEqual(nativeJunctionCorners(row.input,row.options),{points:[],limits:[]});
  assert.throws(()=>nativeJunctionCorners(row.input,{...row.options,angleConstants:undefined}),/angle constants/);
  assert.throws(()=>nativeJunctionCorners(row.input,{...row.options,trailingCurve:undefined}),/corner inputs/);
  assert.throws(()=>nativeJunctionCorners({...row.input,angles:[NaN]},row.options),/corner inputs/);
});
