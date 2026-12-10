import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeStaticRoadQueries} from '../src/static-road-queries.js';
import {nativeGraphNearestCurve} from '../src/graph-nearest-curve.js';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-graph-nearest-curve.json',import.meta.url)));

test('bounded static cache preserves exact native query results and isolates returned records',()=>{
 for(const row of fixture.cases){
  const graph=structuredClone(row.initial),cache=new NativeStaticRoadQueries(graph,3);
  for(const {input} of row.steps){
   const {position,radius,mask}=input,expected=nativeGraphNearestCurve(graph,position,radius,mask,{indexFlag:1});
   assert.deepEqual(cache.nearestCurve(position,radius,mask),expected);
   const hit=cache.nearestCurve(position,radius,mask);assert.deepEqual(hit,expected);
   if(hit)hit.parameter=-123;
   assert.deepEqual(cache.nearestCurve(position,radius,mask),expected);
   assert.ok(cache.entries.size<=3);
  }
  assert.equal(cache.hits,row.steps.length*2);
 }
});

test('native topology revisions invalidate hits and misses; keys retain radius, mask and signed zero',()=>{
 const graph=nativeGraphConstruct(),cache=new NativeStaticRoadQueries(graph,4),mask=Array(8).fill(0);
 assert.equal(cache.nearestCurve([0,0,0],100,mask),null);
 const ids=nativeGraphAddPoints(graph,[[0,1,0],[10,1,0]]);nativeGraphAddPolyline(graph,0,ids);
 assert.equal(cache.nearestCurve([0,0,0],100,mask).segmentIndex,0);
 assert.equal(cache.nearestCurve([0,0,0],0,mask),null);
 assert.equal(cache.nearestCurve([0,0,0],100,[2,0,0,0,0,0,0,0]),null);
 cache.nearestCurve([-0,0,0],100,mask);assert.equal(cache.entries.size,4);
 assert.throws(()=>cache.nearestCurve([NaN,0,0],100,mask),/curve-query/);
 assert.throws(()=>cache.nearestCurve([0,0,0],100,Array(8).fill(-1)),/curve-query/);
});
