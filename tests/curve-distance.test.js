import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDistanceCurveSample,nativeCurveArcSamples,nativeArcParameterDistance,nativeArcDistanceParameter,createNativeArcLookup} from '../src/curve-distance.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-curve-distance.json',import.meta.url),'utf8'));
test('native distance derivatives, curvature and eight-bin arc samples retain exact reference operation order',()=>{
  assert.equal(source.tables.length,33);
  for(const [index,row] of source.tables.entries()){
    for(const sample of row.samples)assert.deepEqual(nativeDistanceCurveSample(row.controls,sample.parameter),{derivative:sample.derivative,curvature:sample.curvature},'native differential '+index+' at '+sample.parameter);
    assert.deepEqual(nativeCurveArcSamples(row.controls,{length:row.length,offset:row.offset}),row.expected,'native table '+index);
  }
});
test('both directions of the distance lookup match native boundaries, negative distances and multi-curve seams',()=>{
  assert.equal(source.lookups.length,23);
  for(const [index,row] of source.lookups.entries()){
    const before=[...row.distances];
    const lookup=createNativeArcLookup(row.distances);
    for(const query of row.parameters){
      assert.equal(nativeArcParameterDistance(row.distances,query.piece,query.parameter),query.expected,'parameter lookup '+index+' '+JSON.stringify(query));
      assert.equal(lookup.distance(query.piece,query.parameter),query.expected);
    }
    for(const query of row.positions){
      assert.deepEqual(nativeArcDistanceParameter(row.distances,query.distance),query.expected,'distance lookup '+index+' '+query.distance);
      assert.deepEqual(lookup.marker(query.distance),query.expected);
    }
    assert.deepEqual(row.distances,before);
    const last=lookup.marker(row.distances.at(-1));row.distances.fill(0);
    assert.deepEqual(lookup.marker(before.at(-1)),last,'prepared road table owns its sample snapshot');
    row.distances.splice(0,row.distances.length,...before);
  }
});
test('distance changes along a curved cubic do not silently assume a linear parameter',()=>{
  const row=source.tables[1];const table=nativeCurveArcSamples(row.controls).distances;
  const marker=nativeArcDistanceParameter(table,table.at(-1)*.25);
  assert.ok(Math.abs(marker.parameter-.25)>.01);
  const pair=source.lookups.at(-1).distances;
  assert.deepEqual(nativeArcDistanceParameter(pair,pair[7]),{piece:0,parameter:1,bin:7});
});
test('malformed or flat tables and degenerate curves cannot produce a valid frontage marker',()=>{
  assert.equal(nativeCurveArcSamples(Array.from({length:4},()=>[0,0,0])),null);
  assert.equal(nativeArcDistanceParameter(Array(8).fill(0),0),null);
  for(const values of [[],[1],Array(8).fill(NaN),[2,1,2,3,4,5,6,7]])assert.throws(()=>nativeArcDistanceParameter(values,1),/table/);
  assert.throws(()=>nativeArcParameterDistance([1,2,3,4,5,6,7,8],1,.5),/marker/);
  assert.throws(()=>nativeCurveArcSamples([[0,0,0]]),/cubic/);
});
