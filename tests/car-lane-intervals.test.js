import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarNoNodeLaneIntervals,nativeCarHandlerRoadDefaults} from '../src/car-lane-intervals.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-lane-intervals.json',import.meta.url)));

test('128 whole original no-node path updates establish active lane bounds and retain inactive storage',()=>{
 assert.equal(fixture.cases.length,128);
 for(const {input,expected}of fixture.cases){
  const graph={paths:[{nodes:input.nodes}],pathSlots:[input.active?0:1]};
  const queries=[];
  class ActualNodes extends Map{has(node){queries.push(node);return super.has(node);}}
  const previous={minimum:input.initial.slice(0,4),maximum:input.initial.slice(4,8)};
  const result=nativeCarNoNodeLaneIntervals(graph,0,{graph,nodes:new ActualNodes()},previous);
  assert.deepEqual(result,{minimum:expected.values.slice(0,4),maximum:expected.values.slice(4,8)});
  assert.deepEqual(queries,expected.nodeQueries);
  if(!input.active)assert.equal(result,previous);
 }
});

test('original handler initialization establishes the distance field and connection definition for all captured identities',()=>{
 assert.equal(fixture.configuration.length,5);
 for(const row of fixture.configuration)assert.deepEqual(nativeCarHandlerRoadDefaults(row.handler),{distance2a4:row.distance2a4,defaultConnectionDefinition:row.connectionDefinition});
});

test('all16 original no-node interval fields survive construction and inactive retention for driveway transition consumers',()=>{
 for(const {input,expected}of fixture.cases){
  const graph={paths:[{nodes:input.nodes}],pathSlots:[input.active?0:1]},keys=['minimum','maximum','oppositeMinimum','oppositeMaximum'];
  const previous=Object.fromEntries(keys.map((key,index)=>[key,input.initial.slice(index*4,index*4+4)]));
  const result=nativeCarNoNodeLaneIntervals(graph,0,{graph,nodes:new Map()},previous,true);
  assert.deepEqual(keys.flatMap(key=>result[key]),expected.values);
 }
});

test('an endpoint record requires boundary projection and an unrelated manager cannot assert absence',()=>{
 const graph={paths:[{nodes:[4,8]}],pathSlots:[0]},previous={minimum:[.1,.2,.3,.4],maximum:[.5,.6,.7,.8]};
 for(const node of [4,8])assert.throws(()=>nativeCarNoNodeLaneIntervals(graph,0,{graph,nodes:new Map([[node,{}]])},previous),/boundary projection/);
 assert.throws(()=>nativeCarNoNodeLaneIntervals(graph,0,{graph:{},nodes:new Map()},previous),/actual node-manager/);
 assert.deepEqual(previous,{minimum:[.1,.2,.3,.4],maximum:[.5,.6,.7,.8]});
});
