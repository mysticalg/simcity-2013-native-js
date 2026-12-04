import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningFrontage} from '../src/zoning-frontage-geometry.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-frontage.json',import.meta.url),'utf8'));

test('frontage driver matches original instructions across road ends, curves, bounds and multi-part ranges',()=>{
  assert.equal(source.cases.length,68);
  for(const [index,row] of source.cases.entries())assert.deepEqual(nativeZoningFrontage(row.curves,row.options),row.expected,'native frontage '+index);
});

test('frontage preserves shared edge vertices and outward side without substituting a world grid',()=>{
  const row=source.cases[15],out=nativeZoningFrontage(row.curves,row.options);
  assert.equal(out.records.length,13);
  for(let i=1;i<out.records.length;i++){
    assert.strictEqual(out.records[i].points[1],out.records[i-1].points[0]);
    assert.strictEqual(out.records[i].points[3],out.records[i-1].points[2]);
  }
  assert.deepEqual(out.records.at(-1).points[0],[100,0,0]);
  assert.equal(out.records[0].points[2][1],-128);
  assert.deepEqual(nativeZoningFrontage(row.curves,{...row.options,side:-1}).records[0].points[2],[out.records[0].points[0][0],128,0]);
});

test('frontage rejects invalid source geometry and bounds without emitting NaN parcels',()=>{
  const row=source.cases[15];
  assert.throws(()=>nativeZoningFrontage([],row.options),/chain/);
  assert.throws(()=>nativeZoningFrontage(row.curves,{...row.options,stride:0}),/dimensions/);
  assert.throws(()=>nativeZoningFrontage(row.curves,{...row.options,bounds:[0,0,0,-1,1,1]}),/bounds/);
  assert.throws(()=>nativeZoningFrontage(row.curves,{...row.options,end:{piece:1,parameter:1}}),/marker/);
  assert.throws(()=>nativeZoningFrontage([Array.from({length:4},()=>[0,0,0])],row.options),/Degenerate/);
});

test('a noncanonical zero-progress seam cannot trap the browser in a frontage loop',()=>{
  const row=source.cases.find(row=>row.curves.length===2);
  // Distance lookup returns the preceding piece's t=1 at this same seam;
  // callers must resolve that alias instead of repeatedly requesting t=0.
  assert.throws(()=>nativeZoningFrontage(row.curves,{...row.options,end:{piece:1,parameter:0}}),/did not converge/);
});
