import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadNodeGeometry,nativeRoadNodeBoundary,nativeRoadNodeTransport,nativeRoadNodeFrame,nativeRoadNodeRuntime} from '../src/native-road-node-geometry.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-node-geometry.json',import.meta.url)));
const f=Math.fround;
function setup(row){
 const graph=nativeGraphConstruct(),center=nativeGraphAddPoints(graph,[row.center])[0];
 for(const[index,arm]of row.arms.entries()){
  const end=nativeGraphAddPoints(graph,[row.center.map((n,axis)=>f(n+arm.tangent[axis]))])[0];
  const path=nativeGraphAddPolyline(graph,index,arm.reverse?[end,center]:[center,end]).paths[0];
  for(const tangent of graph.paths[path].tangents)graph.tangents[tangent]=arm.tangent.map(n=>arm.reverse?f(-n):n);
 }
 return {graph,center,definitions:{get:kind=>({width:row.arms[kind].definitionWidth,properties:new Map()})},profiles:row.arms.map(arm=>({width:arm.width,offset:arm.offset}))};
}
function close(actual,expected,label){
 if(typeof expected==='number'){assert.ok(Math.abs(actual-expected)<=Math.max(1e-4,Math.abs(expected)*2e-6),label+': '+actual+' != '+expected);return;}
 if(Array.isArray(expected)){assert.equal(actual.length,expected.length,label);for(let i=0;i<expected.length;i++)close(actual[i],expected[i],label+'.'+i);return;}
 for(const key of Object.keys(expected))close(actual[key],expected[key],label+'.'+key);
}
test('complete original node boundary construction matches real source2/3/4-arm executions',()=>{
 assert.equal(fixture.cases.length,12);
 for(const[index,row]of fixture.cases.entries()){
  const s=setup(row),actual=nativeRoadNodeGeometry(s.graph,s.center,{...s,runtime:fixture.options}),expected=row.expected;
  assert.deepEqual(actual.slotRecordIndices,expected.slotRecordIndices,'node slots '+index);
  assert.deepEqual(actual.frame,expected.frame,'node frame '+index);
  close(actual.pathAngles,expected.pathAngles,'path angles '+index);
  close(actual.prepared.angles,expected.prepared.angles,'prepared angles '+index);
  close(actual.prepared.chains,expected.prepared.chains,'prepared chains '+index);
  assert.deepEqual(actual.widths,expected.widths,'source widths '+index);
  close(actual.inner,expected.inner,'inner boundary '+index);close(actual.outer,expected.outer,'outer boundary '+index);
  assert.equal(expected.trace['00825570'],2);assert.equal(expected.trace['006c5b00'],1);
  for(let path=0;path<row.arms.length;path++)assert.ok(nativeRoadNodeBoundary(actual,path));
  assert.equal(nativeRoadNodeBoundary(actual,99),null);
 }
});
test('manager uses captured original node frame constants and actual authored continuation rings',()=>{
 const s=setup(fixture.cases.at(-1)),transport=nativeRoadNodeTransport(s.graph);
 assert.equal(transport.segments.size,4);assert.deepEqual(nativeRoadNodeFrame([[1,0,0],[0,1,0],[-1,0,0]],nativeRoadNodeRuntime),{orientationVector:[0,0,1],referenceVector:[0,1,0]});
 for(const row of transport.segments.values())assert.equal(row.endpointConnections.flat().length,3);
});
test('complete source frame selection covers all candidate axes and exceptional fallback',()=>{
 assert.equal(fixture.frames.length,36);
 for(const row of fixture.frames)assert.deepEqual(nativeRoadNodeFrame(row.directions,fixture.options),row.expected);
 assert.ok(fixture.frames.some(row=>row.expected.orientationVector.every(value=>value===nativeRoadNodeRuntime.frameFallbackNormal)));
});
