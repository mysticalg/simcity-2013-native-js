import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningSegmentIntersection,nativeCollinearSegmentContains} from '../src/zoning-intersection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-intersection.json',import.meta.url),'utf8'));
test('frontage intersections match 168 original instruction cases including overlap and degenerate segments',()=>{
  assert.equal(source.cases.length,168);
  for(const [i,row] of source.cases.entries())assert.deepEqual(nativeZoningSegmentIntersection(row.points),row.expected,'native intersection '+i);
});
test('native collinear containment preserves its axis-only precondition',()=>{
  assert.equal(source.containment.length,7);
  for(const row of source.containment)assert.equal(nativeCollinearSegmentContains(row.points),row.expected);
  assert.equal(nativeCollinearSegmentContains([[5,1],[0,0],[10,0]]),true,'not a general point-to-line test');
});
test('intersection rejects incomplete and nonfinite data before geometry can enter a parcel pool',()=>{
  assert.throws(()=>nativeZoningSegmentIntersection([[0,0]]),/points/);
  assert.throws(()=>nativeZoningSegmentIntersection([[0,0],[1,1],[0,1],[NaN,0]]),/points/);
  assert.throws(()=>nativeCollinearSegmentContains([[0,0],[1,1],[Infinity,0]]),/points/);
});
