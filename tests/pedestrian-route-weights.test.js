import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativePreparePedestrianRouteWeights}from'../src/pedestrian-route-weights.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-route-weights.json'));
test('pedestrian directional costs match every complete original unrolled/remainder execution',()=>{
 assert.equal(fixture.routine,'0083bac0');assert.equal(fixture.cases.length,64);
 for(const row of fixture.cases){const state={pathWeights:[row.first.slice(),row.second.slice()]},graph={pathLengths:row.lengths.slice()};nativePreparePedestrianRouteWeights(state,graph);assert.deepEqual(state.pathWeights,row.expected);assert.deepEqual(graph.pathLengths,row.lengths);}
});
test('pedestrian cost refresh validates storage before writing and retains directional aliases',()=>{
 const first=new Float32Array([4,5]),second=new Float32Array([6,7,8]),state={pathWeights:[first,second]},graph={pathLengths:[1.1,2.2,3.3]};
 nativePreparePedestrianRouteWeights(state,graph);assert.equal(state.pathWeights[0],first);assert.equal(state.pathWeights[1],second);assert.deepEqual([...first],[Math.fround(1.1),Math.fround(2.2)]);assert.deepEqual([...second],[Math.fround(1.1),Math.fround(2.2),8]);
 for(const bad of[{pathLengths:[1]},{pathLengths:[1,NaN]},{pathLengths:[1,Infinity]}]){const before=[...first];assert.throws(()=>nativePreparePedestrianRouteWeights(state,bad));assert.deepEqual([...first],before);}
});
