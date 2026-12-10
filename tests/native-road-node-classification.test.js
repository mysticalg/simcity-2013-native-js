import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadNodeGeometry} from '../src/native-road-node-geometry.js';
import {nativeRoadNodeClassification} from '../src/native-road-node-classification.js';
import {roadDistanceHalfAngle} from '../src/road-node-angle-runtime.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-node-classification.json',import.meta.url))),catalog=JSON.parse(readFileSync(new URL('../assets/traffic/road-node-properties.json',import.meta.url))),f=Math.fround;
const configuration=new Map(Object.entries(catalog.configuration.properties).map(([key,value])=>[parseInt(key,16),value]));
function setup(row){
 const graph=nativeGraphConstruct(),center=nativeGraphAddPoints(graph,[row.node.center])[0];
 for(const[index,arm]of row.node.arms.entries()){
  const end=nativeGraphAddPoints(graph,[row.node.center.map((n,axis)=>f(n+arm.tangent[axis]))])[0];
  const path=nativeGraphAddPolyline(graph,arm.kind??index,arm.reverse?[end,center]:[center,end]).paths[0];
  for(const tangent of graph.paths[path].tangents)graph.tangents[tangent]=arm.tangent.map(n=>arm.reverse?f(-n):n);
 }
 return {graph,center,definitions:{get:kind=>({identity:row.identities[kind],raw10:row.costs[kind],width:row.node.arms[kind].definitionWidth,properties:new Map()})},profiles:row.node.arms.map(arm=>({width:arm.width,offset:arm.offset}))};
}
test('installed table-driven node connection kinds and through-pairs match84whole source compositions',()=>{
 assert.equal(fixture.cases.length,84);
 for(const[index,row]of fixture.cases.entries()){
  const s=setup(row),record=nativeRoadNodeGeometry(s.graph,s.center,{...s,runtime:fixture.options});
  const result=nativeRoadNodeClassification(record,s.definitions,configuration,{anglePi:roadDistanceHalfAngle});
  assert.deepEqual(result.connectionKinds,row.expected.connectionKinds,'native node kinds '+index);
  assert.deepEqual(result.throughPairs,row.expected.throughPairs,'native through pairs '+index);
  assert.equal(result.graphNode,0);
  for(let i=0;i<result.paths.length;i++){assert.equal(result.paths[i].encoded,row.expected.paths[i].encoded);assert.ok(Math.abs(result.paths[i].angle-row.expected.paths[i].angle)<1e-5);}
 }
});
