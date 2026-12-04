import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeTransportSegmentCurve,collectNativeTransportCurves,collectNativeZoningRoadEdge,nativeZoningRoadFrontage} from '../src/zoning-road-collection.js';
import {nativeZoningFrontage} from '../src/zoning-frontage-geometry.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-collection.json',import.meta.url),'utf8'));
const state=row=>({...row.transport,segments:new Map(row.transport.segments),paths:new Map(row.transport.paths)});
test('transport cubics and road-edge collection match original segment/collector/distance instructions',()=>{
  assert.ok(source.cases.length>=80);
  source.cases.forEach((row,i)=>{
    const s=state(row),expected=row.expected;
    if(expected.knownNativeDefect){
      if(expected.chain.declaredCount!==expected.chain.segmentIndices.length)assert.throws(()=>collectNativeTransportCurves(s,row.pathIndex),/Incomplete native transport curve chain/,'short chain '+i);
      else assert.throws(()=>collectNativeZoningRoadEdge(s,row.pathIndex,row.options),/Degenerate/,'nonfinite offset '+i);
      return;
    }
    const before=structuredClone(s),chain=collectNativeTransportCurves(s,row.pathIndex);
    assert.deepEqual(chain,{curves:expected.chain.curves,segmentIndices:expected.chain.segmentIndices},'native chain '+i);
    for(const [j,index] of chain.segmentIndices.entries())assert.deepEqual(nativeTransportSegmentCurve(s,index),expected.chain.curves[j],'native segment '+i+' '+index);
    assert.deepEqual(collectNativeZoningRoadEdge(s,row.pathIndex,row.options),expected.edge,'native edge '+i);
    assert.deepEqual(s,before,'collection must preserve source transport '+i);
    assert.ok(expected.chain.connectionQueries.every(r=>r.flags.every(n=>n===1)));
  });
});
test('collected road edges feed the original frontage walker with matching geometry and ranges',()=>{
  for(const [i,row] of source.cases.entries())if(row.expected.frontage){
    const combined=nativeZoningRoadFrontage(state(row),row.pathIndex,{...row.options,...row.expected.frontageOptions});
    assert.deepEqual(combined.edge,row.expected.edge,'combined collector '+i);assert.deepEqual(combined.frontage,row.expected.frontage,'combined frontage '+i);
  }
});
test('prepared native arc tables retain their rounding separately from range normalization totals',()=>{
  const row=source.cases.find(r=>r.expected.frontage&&r.expected.frontage.startFraction!==1&&r.expected.edge.distances.at(-1)!==r.expected.edge.rangeTotal),s=state(row);
  assert.ok(row);const {edge,frontage}=nativeZoningRoadFrontage(s,row.pathIndex,{...row.options,...row.expected.frontageOptions});
  assert.equal(frontage.cursorDistance,edge.distances.at(-1));assert.equal(frontage.startFraction,row.expected.frontage.startFraction);assert.notEqual(frontage.startFraction,1);
  assert.throws(()=>nativeZoningFrontage(edge.curves,{...row.expected.frontageOptions,arcDistances:[1]}),/prepared/);
  const invalid=[...edge.distances];invalid[1]=-1;assert.throws(()=>nativeZoningFrontage(edge.curves,{...row.expected.frontageOptions,arcDistances:invalid}),/distance table/);
});
test('early native chain exit is refused before unwritten cubics can become frontage geometry',()=>{
  const rows=source.cases.filter(r=>r.expected.knownNativeDefect?.includes('unwritten'));
  assert.equal(rows.length,4);
  for(const row of rows){assert.ok(row.expected.chain.declaredCount>row.expected.chain.curves.length);assert.throws(()=>collectNativeZoningRoadEdge(state(row),row.pathIndex,row.options),/Incomplete/);}
});
test('malformed nodes, tangent data and nonfinite offsets fail explicitly',()=>{
  const row=source.cases.find(r=>r.expected.edge?.accepted),s=state(row);
  assert.throws(()=>collectNativeZoningRoadEdge(s,0,{width:Infinity,side:1}),/offset/);
  assert.throws(()=>nativeTransportSegmentCurve(s,999),/Absent/);
  s.nodes[0]=[NaN,0,0];assert.throws(()=>nativeTransportSegmentCurve(s,0),/point/);
});
