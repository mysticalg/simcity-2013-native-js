import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadNodeGeometry} from '../src/native-road-node-geometry.js';
import {nativeCarNodeLaneIntervals,nativeCarBoundaryProjection} from '../src/car-node-lane-intervals.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-node-lane-intervals.json',import.meta.url))),f=Math.fround;
function setup(row){
 const graph=nativeGraphConstruct(),center=nativeGraphAddPoints(graph,[row.center])[0];
 for(const[index,arm]of row.arms.entries()){
  const end=nativeGraphAddPoints(graph,[row.center.map((n,axis)=>f(n+arm.tangent[axis]))])[0];
  const path=nativeGraphAddPolyline(graph,index,arm.reverse?[end,center]:[center,end]).paths[0];
  for(const tangent of graph.paths[path].tangents)graph.tangents[tangent]=arm.tangent.map(n=>arm.reverse?f(-n):n);
 }
 return {graph,center,definitions:{get:kind=>({width:row.arms[kind].definitionWidth,properties:new Map()})},profiles:row.arms.map(arm=>({width:arm.width,offset:arm.offset}))};
}
test('complete original node geometry and public lane trimming match24source compositions',()=>{
 assert.equal(fixture.cases.length,24);
 for(const[index,row]of fixture.cases.entries()){
  const s=setup(row.node),record=nativeRoadNodeGeometry(s.graph,s.center,{...s,runtime:fixture.options});
  const actual=nativeCarNodeLaneIntervals(s.graph,0,{graph:s.graph,nodes:new Map([[s.center,record]])},{style:row.style,oneSided:row.oneSided});
  for(const key of ['minimum','maximum','oppositeMinimum','oppositeMaximum'])for(let lane=0;lane<4;lane++)assert.ok(Math.abs(actual[key][lane]-row.expected[key][lane])<2e-5,'native lane interval '+index+' '+key+' '+lane+': '+actual[key][lane]+' != '+row.expected[key][lane]);
 }
});
test('native boundary projection refines the cubic and refuses foreign or stale node owners',()=>{
 const controls=[[0,0,0],[20,50,0],[80,50,0],[100,0,0]];
 const parameter=nativeCarBoundaryProjection(controls,[50,40,0]);assert.ok(parameter>.49&&parameter<.51);
 const s=setup(fixture.cases[0].node),geometry={graph:s.graph,nodes:new Map(),graphChangeCount:s.graph.changeCount+1};
 assert.throws(()=>nativeCarNodeLaneIntervals(s.graph,0,geometry,{style:fixture.cases[0].style}),/must refresh/);
 assert.throws(()=>nativeCarNodeLaneIntervals(s.graph,0,{graph:{},nodes:new Map()},{style:fixture.cases[0].style}),/actual node-manager/);
});
