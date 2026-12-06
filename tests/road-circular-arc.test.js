import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {nativeCircularRoadArc,nativeCircularRoadSamples} from '../src/road-circular-arc.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-circular-road.json',import.meta.url)));
test('128 original circular road calculations retain acceptance, fitted center, radius and sampling requests',()=>{
 for(const [i,row]of source.cases.entries()){
  const actual=nativeCircularRoadArc(row.start,row.tangent,row.end,source.anglePeriod);
  assert.equal(actual!==null,row.accepted,`acceptance ${i}`);
  if(!actual)continue;
  const expected=row.requests[0];assert.equal(actual.count,expected.count,`sample count ${i}`);
  for(const key of ['center','radius','angle','step']){
   const a=Array.isArray(actual[key])?actual[key]:[actual[key]],b=Array.isArray(expected[key])?expected[key]:[expected[key]];
   for(let j=0;j<a.length;j++)assert.ok(Math.abs(a[j]-b[j])<=Math.max(1e-6,Math.abs(b[j])*3e-7),`${i} ${key} ${a[j]} vs ${b[j]}`);
  }
  const points=nativeCircularRoadSamples(actual,p=>p),expectedPoints=row.sampledPaths.flat();
  assert.equal(points.length,expectedPoints.length,`original sample append count ${i}`);
  for(let j=0;j<points.length;j++)for(let axis=0;axis<3;axis++)assert.ok(Math.abs(points[j][axis]-expectedPoints[j][axis])<=Math.max(.0005,Math.abs(expectedPoints[j][axis])*1e-6),`native sample ${i}/${j}/${axis}`);
 }
});
test('native arc samples keep endpoint heights, projected intermediate heights and cumulative Float angle',()=>{
 const request=nativeCircularRoadArc([0,0,10],[1,0,0],[100,100,20],source.anglePeriod),seen=[];
 const points=nativeCircularRoadSamples(request,p=>{seen.push(p);return [p[0],p[1],30];});
 assert.deepEqual(points[0],[0,0,10]);assert.deepEqual(points.at(-1),[100,100,20]);
 assert.equal(seen.length,points.length-2);assert.ok(points.slice(1,-1).every(p=>p[2]===30));
 assert.ok(points.length>3);assert.ok(points[1][0]>0&&points[1][1]<points[1][0]);
 assert.throws(()=>nativeCircularRoadSamples(request,()=>[NaN,0,0]),/invalid position/);
});
