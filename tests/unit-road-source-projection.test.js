import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAttachUnitRoadSource} from '../src/unit-road-source-projection.js';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';

test('original source attachment matches192 whole native cache, anchor, mask and query executions',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-road-source-projection.json',import.meta.url)));
 for(const{input,expected}of fixture.cases){
  const key=input.reference.join(':'),cache=new Map(input.cache?[[key,structuredClone(input.cache)]]:[]),calls=[];
  const context={graph:{pathSlots:input.pathSlots},sourceUnitCache:cache,allowedKinds:input.allowedKinds,targetRadius84:input.radius};
  let query=0;
  const result=nativeAttachUnitRoadSource(context,{frame:{position:input.position}},{
   unitReference:()=>input.reference,
   sourceAnchor:()=>{calls.push({kind:'anchor'});return input.anchor;},
   nearestCurve:position=>{calls.push({kind:'query',position});return input.queries[query++];},
  });
  assert.deepEqual(result,expected.hit);assert.deepEqual(cache.get(key)??null,expected.cache);assert.deepEqual(calls,expected.calls);
 }
});

test('a retained original path generation avoids both anchor and query work until the Unit moves or path is replaced',()=>{
 const context={graph:{pathSlots:[2]},sourceUnitCache:new Map(),allowedKinds:[1,0,0,0,0,0,0,0],targetRadius84:30};
 const unit={frame:{position:[10,20,30]}};let anchors=0,queries=0;
 const providers={unitReference:()=>[40,2],sourceAnchor:()=>{anchors++;return[10,36,30];},nearestCurve:()=>{queries++;return{segmentIndex:0,parameter:Math.fround(.2)};}};
 nativeAttachUnitRoadSource(context,unit,providers);
 for(let frame=0;frame<60;frame++)nativeAttachUnitRoadSource(context,unit,providers);
 assert.equal(anchors,1);assert.equal(queries,1);
 context.graph.pathSlots[0]=4;nativeAttachUnitRoadSource(context,unit,providers);assert.equal(queries,2);
 unit.frame.position[0]=11;nativeAttachUnitRoadSource(context,unit,providers);assert.equal(queries,3);
 assert.equal(context.sourceUnitCache.get('40:2').generation,4);
});

test('source attachment queries an actual constructed road, including the original failed-anchor then Unit-position fallback',()=>{
 const graph=nativeGraphConstruct(),ids=nativeGraphAddPoints(graph,[[-100,0,0],[100,0,0]]);
 nativeGraphAddPolyline(graph,0,ids);
 const context={graph,sourceUnitCache:new Map(),allowedKinds:[1,0,0,0,0,0,0,0],targetRadius84:30};
 const hit=nativeAttachUnitRoadSource(context,{frame:{position:[10,5,0]}},{unitReference:()=>[100,2],sourceAnchor:()=>[10,200,0]});
 assert.equal(hit.path,0);assert.ok(hit.parameter>.5&&hit.parameter<.6);
 assert.deepEqual(context.sourceUnitCache.get('100:2').position,[10,5,0]);
 assert.equal(context.sourceUnitCache.get('100:2').generation,graph.pathSlots[0]);
 context.sourceUnitCache.clear();context.allowedKinds=[2,0,0,0,0,0,0,0];
 assert.equal(nativeAttachUnitRoadSource(context,{frame:{position:[10,5,0]}},{unitReference:()=>[100,2],sourceAnchor:()=>[10,200,0]}),null);
 assert.equal(context.sourceUnitCache.size,0);
});
