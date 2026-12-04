import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareNativeJunctionGeometry,nativeJunctionTransportContinuation,nativeRoadCurveChordDeviation} from '../src/road-junction-preparation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-junction-preparation.json',import.meta.url),'utf8'));
const state=row=>({...row.transport,segments:new Map(row.transport.segments),paths:new Map(row.transport.paths)});
test('original connected-arm layout and complete slot-geometry preparation match native outputs',()=>{
  assert.equal(fixture.cases.length,77);
  for(const [i,row] of fixture.cases.entries())assert.deepEqual(prepareNativeJunctionGeometry(state(row),row.connections,row.options),row.expected,'native node preparation '+i);
});
test('fixtures execute weighted gap angles, general gaps, reverse chains, placeholders and four-piece caps',()=>{
  for(const key of ['weightedGap','generalGap','placeholder'])assert.ok(fixture.cases.some(r=>r.trace[key]>0),key);
  assert.ok(fixture.cases.some(r=>r.expected.reversed.some(Boolean)));
  assert.ok(fixture.cases.some(r=>r.transport.segments.length>4&&r.expected.segmentIndices.some(a=>a.length===4)));
  for(const row of fixture.cases)assert.equal(row.expected.connectionQueries.length,row.expected.segmentIndices.flat().length,'final continuation query');
});
test('source continuation requires one connection in the same road part and the requested endpoint',()=>{
  const s={segments:new Map([[0,{pathIndex:1,endpointConnections:[[],[2]]}],[1,{pathIndex:1,endpointConnections:[[0],[4,6]]}],[2,{pathIndex:2,endpointConnections:[[0],[]]}]])};
  assert.equal(nativeJunctionTransportContinuation(s,0,0),-1);assert.equal(nativeJunctionTransportContinuation(s,0,1),1);
  assert.equal(nativeJunctionTransportContinuation(s,1,1),-1);s.segments.get(0).endpointConnections[1]=[4];assert.equal(nativeJunctionTransportContinuation(s,0,1),-1);
  assert.throws(()=>nativeJunctionTransportContinuation(s,0,2),/endpoint/);
});
test('source chord deviation is zero for straight controls and records nonfinite coincident endpoints',()=>{
  assert.equal(nativeRoadCurveChordDeviation([[0,0,0],[1,0,0],[2,0,0],[3,0,0]]),0);
  assert.equal(nativeRoadCurveChordDeviation([[0,0,0],[1,3,0],[2,4,0],[3,0,0]]),7);
  assert.ok(Number.isNaN(nativeRoadCurveChordDeviation([[0,0,0],[1,3,0],[2,4,0],[0,0,0]])));
});
