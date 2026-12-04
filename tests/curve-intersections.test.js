import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeQuadraticRoots,nativeCubicRoots} from '../src/curve-polynomial.js';
import {nativeCurveAxisBounds,nativeSegmentCurveIntersections,nativePlanarCurveIntersections} from '../src/curve-intersections.js';
import {sampleNativeRoadCurve} from '../src/zoning-road-projection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-curve-intersections.json',import.meta.url),'utf8')),original={...source.angleConstants,repairKnownDefects:false};
test('polynomial roots retain original float branches, ordering and nonfinite reference outputs',()=>{
  assert.equal(source.polynomials.length,111);
  for(const [i,row] of source.polynomials.entries()){
    const result=row.coefficients.length===3?nativeQuadraticRoots(row.coefficients):nativeCubicRoots(row.coefficients,original);
    assert.deepEqual(result.map(n=>Number.isFinite(n)?n:null),row.expected,'native polynomial '+i);
  }
});
test('axis bounds match all 67 original extrema routines in compatibility mode',()=>{
  for(const [i,row] of source.bounds.entries())assert.deepEqual(nativeCurveAxisBounds(row.values,original),row.expected,'native bounds '+i);
});
test('segment/cubic intersections match 64 complete original analytic executions',()=>{
  assert.equal(source.segments.length,64);
  for(const [i,row] of source.segments.entries())assert.deepEqual(nativeSegmentCurveIntersections(row.start,row.end,row.curve,original),row.expected,'native segment/cubic '+i);
});
test('planar curve intersection search matches 124 complete original recursive executions',()=>{
  for(const [i,row] of source.intersections.entries())assert.deepEqual(nativePlanarCurveIntersections(row.a,row.b,{...row.options,...original}),row.expected,'native recursive intersection '+i);
});
test('the first negative cube-root operand receives the same sign guard as the second',()=>{
  const row=source.polynomials.find(r=>r.coefficients.join(',')==='-8,24,-9,1');assert.deepEqual(row.expected,[null]);
  const roots=nativeCubicRoots(row.coefficients,source.angleConstants);assert.equal(roots.length,1);const t=roots[0];
  assert.ok(t>=0&&t<=1);assert.ok(Math.abs(((t-9)*t+24)*t-8)<1e-4);
  const segment=source.segments.find(r=>r.curve[0][1]===-8);assert.deepEqual(segment.expected,[]);
  const hits=nativeSegmentCurveIntersections(segment.start,segment.end,segment.curve,source.angleConstants);assert.equal(hits.length,1);assert.ok(Math.abs(sampleNativeRoadCurve(segment.curve,hits[0].curveT).point[1])<1e-4);
});
test('quadratic extrema repair prevents endpoint-only bounds from losing two crossings',()=>{
  const row=source.bounds.find(r=>r.values.join(',')==='0,3,3,0');assert.deepEqual(row.expected,[0,0]);assert.deepEqual(nativeCurveAxisBounds(row.values),[0,2.25]);
  const rowPair=source.intersections.find(r=>r.a[1][1]===3&&r.b[1][1]===-1&&r.options.tolerance===.1&&r.options.maxResults===3);assert.deepEqual(rowPair.expected,[]);
  const hits=nativePlanarCurveIntersections(rowPair.a,rowPair.b,{...rowPair.options,...source.angleConstants});assert.equal(hits.length,2);
  for(const hit of hits){const a=sampleNativeRoadCurve(rowPair.a,hit.a).point,b=sampleNativeRoadCurve(rowPair.b,hit.b).point;assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.1);}
});
test('capacity, invalid data and nonconvergent work have explicit bounds',()=>{
  const row=source.intersections[0];assert.deepEqual(nativePlanarCurveIntersections(row.a,row.b,{maxResults:0}),[]);
  assert.throws(()=>nativePlanarCurveIntersections(row.a,row.b,{tolerance:0}),/options/);
  assert.throws(()=>nativeCubicRoots([1,2,3,4]),/angle constants/);
  const pair=source.intersections.find(r=>r.a[1][1]===3&&r.b[1][1]===-1);
  assert.throws(()=>nativePlanarCurveIntersections(pair.a,pair.b,{...source.angleConstants,workLimit:1}),/converge/);
});
