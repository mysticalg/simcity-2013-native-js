import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitRoadBounds,nativeUnitRoadSourceAnchor,nativeHeadlessUnitRoadSource} from '../src/unit-road-source-anchor.js';
import {unitSourceAnchorOrigin,unitSourceBoundsDefaultScale,unitSourceProjectionDistanceSquaredThreshold} from '../src/worker-anchor-runtime.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-unit-road-source-anchor.json',import.meta.url)));
const properties=record=>({get:key=>key===0xf9efba?record.box:key===0xfba611?record.scale:null});
test('all130 actual city/regional visual bounds match whole original005CB830 typed reading and scaling',()=>{
 assert.equal(source.bounds.length,130);
 for(const row of source.bounds)assert.deepEqual(nativeUnitRoadBounds(properties(row)),row.expected,row.asset);
 assert.deepEqual(unitSourceAnchorOrigin,source.origin);assert.equal(unitSourceBoundsDefaultScale,1);assert.equal(unitSourceProjectionDistanceSquaredThreshold,Math.fround(.1));
});
test('192 whole original007AD500 source anchors retain maxY selection and exact Float matrix/scale order',()=>{
 for(const row of source.anchors){const trace=[];assert.deepEqual(nativeUnitRoadSourceAnchor({frame:row.frame},{boundsForUnit:()=>{trace.push('bounds');return row.bounds;}}),row.expected);assert.deepEqual(trace,row.trace);}
});
test('192 selected whole007AF070 headless branches retain module precedence, property gate and real anchor fallback',()=>{
 for(const row of source.headless){
  const trace=[],result=nativeHeadlessUnitRoadSource({frame:row.frame},{isModuleUnit:()=>{trace.push('module');return row.module;},
   propertiesForUnit:()=>({get:key=>{trace.push(['property',key]);return row.special;}}),
   boundsForUnit:()=>{trace.push('bounds');return row.bounds;},graphicsService:null});
  assert.deepEqual(result,row.expected);
  //The bound null service replaces the original6382E0 provider lookup;
  //its null early return in7AECA0 executes in the native comparison.
  assert.deepEqual(trace,row.trace.filter(event=>event!=='graphics'));
 }
});
test('unrecovered graphics/special/default-box branches remain explicit and dormant frame bytes are not required',()=>{
 const frame={flags:0,position:[7,8,9],scale:2},bounds=[-5,-6,0,5,6,20];
 assert.deepEqual(nativeUnitRoadSourceAnchor({frame},{boundsForUnit:()=>bounds}),[7,20,9]);
 assert.deepEqual(nativeHeadlessUnitRoadSource({frame:{position:[7,8,9]}},{isModuleUnit:()=>true}),[7,8,9]);
 assert.throws(()=>nativeUnitRoadBounds({get:()=>null}),/bounding box/);
 assert.throws(()=>nativeHeadlessUnitRoadSource({frame},{isModuleUnit:()=>false,propertiesForUnit:()=>({get:()=>({type:1,flags:32768,value:1})}),boundsForUnit:()=>{assert.fail('Special branch must not use ordinary bounds');},graphicsService:null}),/special/);
 assert.throws(()=>nativeHeadlessUnitRoadSource({frame},{isModuleUnit:()=>false,propertiesForUnit:()=>({get:()=>null}),boundsForUnit:()=>bounds,graphicsService:{}}),/headless/);
});
