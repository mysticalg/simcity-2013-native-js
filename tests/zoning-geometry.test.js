import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningGeometry} from '../src/zoning-geometry.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-geometry.json',import.meta.url),'utf8'));
test('adaptive zoning geometry matches original routine output over supplied curve chains and bounds',()=>{
  assert.equal(source.cases.length,81);
  for(const [index,row] of source.cases.entries()){
    const before=structuredClone(row);
    assert.deepEqual(nativeZoningGeometry(row.curves,row.options),row.expected,'native geometry '+index);
    assert.deepEqual(row,before,'geometry inputs cannot be changed');
  }
});
test('straight strips reuse vertices while curves create linked quads, without a replacement raster',()=>{
  const straight=source.cases.find(row=>row.curves.length===1&&row.curves[0][3][0]===100&&row.curves[0][3][1]===0);
  const strip=nativeZoningGeometry(straight.curves,straight.options);
  assert.equal(strip.quads.length,1);assert.equal(strip.vertices.length,4);
  assert.deepEqual(strip.quads[0],[2,0,1,3]);
  assert.ok(strip.vertices[0][0]>0&&strip.vertices[2][0]<100);
  const curved=source.cases.find(row=>row.curves.length===1&&row.curves[0][3][1]===100&&row.options.width===24&&row.options.bounds[0]===-1024);
  const mesh=nativeZoningGeometry(curved.curves,curved.options);
  assert.ok(mesh.quads.length>1);
  assert.ok(mesh.vertices.length<mesh.quads.length*4,'adjacent quads retain shared corner indices');
});
test('native corner-in-bounds filtering can suppress complete strips without silently clipping their polygons',()=>{
  const row=source.cases.find(row=>row.options.bounds[1]===500);
  assert.deepEqual(nativeZoningGeometry(row.curves,row.options),{vertices:[],quads:[]});
});
test('invalid or nonfinite geometry fails before a city or a native pool is modified',()=>{
  const options={width:24,bounds:[-1024,-1024,-1000,1024,1024,1000]};
  assert.deepEqual(nativeZoningGeometry([],options),{vertices:[],quads:[]});
  assert.throws(()=>nativeZoningGeometry([],{...options,width:-1}),/inputs/);
  assert.throws(()=>nativeZoningGeometry([],{...options,bounds:[1,0,0,0,1,1]}),/inputs/);
  assert.throws(()=>nativeZoningGeometry([[[0,0,0],[0,0,0],[50,20,0],[100,0,0]]],options),/Degenerate/);
});
