import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadNodeGeometry} from '../src/native-road-node-geometry.js';
import {nativeOrientedAngle,nativeOrientedUnitAngle} from '../src/road-junction-arms.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-node-degenerate.json',import.meta.url)));
function close(actual,expected,label){
 if(typeof expected==='number'){assert.ok(Number.isFinite(actual));assert.ok(Math.abs(actual-expected)<=Math.max(1e-4,Math.abs(expected)*2e-6),label+': '+actual+' != '+expected);return;}
 if(Array.isArray(expected)){assert.equal(actual.length,expected.length,label);expected.forEach((value,index)=>close(actual[index],value,label+'.'+index));return;}
 for(const key of Object.keys(expected))close(actual[key],expected[key],label+'.'+key);
}
test('eighteen whole original junctions retain finite boundaries for real Float-resolution fragments',()=>{
 assert.equal(fixture.cases.length,18);
 for(const [index,row]of fixture.cases.entries()){
  const graph=nativeGraphConstruct(),center=nativeGraphAddPoints(graph,[row.center])[0];
  for(const [kind,arm]of row.arms.entries()){
   const end=nativeGraphAddPoints(graph,[row.center.map((value,axis)=>Math.fround(value+arm.tangent[axis]))])[0],path=nativeGraphAddPolyline(graph,kind,arm.reverse?[end,center]:[center,end]).paths[0];
   for(const tangent of graph.paths[path].tangents)graph.tangents[tangent]=arm.tangent.map(value=>arm.reverse?Math.fround(-value):value);
  }
  const actual=nativeRoadNodeGeometry(graph,center,{definitions:{get:kind=>({width:row.arms[kind].definitionWidth,properties:new Map()})},profiles:row.arms.map(arm=>({width:arm.width,offset:arm.offset})),runtime:fixture.options}),expected=row.expected;
  assert.ok(expected.trace['nonfinite-normalized-angle-inputs']>0,'whole native routine consumed transient NaN');
  assert.equal(graph.paths.length,row.arms.length,'no source fragment removed');assert.deepEqual(actual.slotRecordIndices,expected.slotRecordIndices,'source unordered insertion '+index);
  for(const key of ['frame','pathAngles','widths','inner','outer'])close(actual[key],expected[key],key+' '+index);
  close(actual.prepared.angles,expected.prepared.angles,'prepared angles '+index);close(actual.prepared.chains,expected.prepared.chains,'prepared chains '+index);
 }
});
test('normalizing angle retains native transient NaN while the unit-angle API continues validating finite inputs',()=>{
 assert.ok(Number.isNaN(nativeOrientedAngle([0,0,0],[1,0,0],[0,0,1],{fullTurn:Math.fround(Math.PI*2)})));
 assert.throws(()=>nativeOrientedUnitAngle([NaN,0,0],[1,0,0],[0,0,1],{fullTurn:Math.fround(Math.PI*2)}),/Invalid native oriented-angle/);
});
