import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleHeightScaleState,nativeVehicleLoadHeightScale,nativeVehicleLatchHeightScaleBase,nativeVehicleUpdateHeightScale} from '../src/vehicle-height-scale.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-height-scale.json',import.meta.url)));
function bits(value){const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);}
function equal(actual,expected,label){assert.equal(bits(actual.baseHeight),bits(expected.baseHeight),label+' base');assert.equal(actual.baseHeightReady,expected.baseHeightReady,label+' latch');assert.deepEqual(actual.scales.map(bits),expected.scales.map(bits),label+' scalars');assert.deepEqual(actual.curves.map(row=>row.map(bits)),expected.curves.map(row=>row.map(bits)),label+' curves');}
test('height property reloads match64 whole original819530 owners, including missing/empty vectors and stale scalar retention',()=>{
 assert.equal(fixture.loads.length,64);fixture.loads.forEach((row,index)=>{const state=structuredClone(row.input),calls=[];nativeVehicleLoadHeightScale(state,id=>{calls.push({method:'FloatArray',id});return row.properties[id.toString(16).padStart(8,'0')];});equal(state,row.state,'load'+index);assert.deepEqual(calls,row.calls);});
});
test('height curves match2048 whole original8192e0 owners with real metadata, unequal/empty/unsorted arrays, boundary heights and source multiplier',()=>{
 assert.equal(fixture.updates.length,2048);fixture.updates.forEach((row,index)=>{const state=structuredClone(row.input);nativeVehicleUpdateHeightScale(state,row.cameraHeight,row.multiplier);equal(state,row.state,'update'+index);});
});
test('base-height latching matches whole819270 readiness/value calls and does not re-query a ready source',()=>{
 assert.equal(fixture.latches.length,24);for(const row of fixture.latches){const state=structuredClone(row.input),calls=[];nativeVehicleLatchHeightScaleBase(state,{isReady:()=>{calls.push({method:'readinessObject'},{method:'ready'});return row.ready;},getValue:id=>{calls.push({method:'value',id});return row.value;}});equal(state,row.state,'latch');assert.deepEqual(calls,row.calls);}
});
test('native constructor defaults and explicit runtime boundaries keep empty source curves at1',()=>{
 const state=nativeVehicleHeightScaleState();assert.deepEqual(nativeVehicleUpdateHeightScale(state,500,1),[1,1,1]);assert.throws(()=>nativeVehicleUpdateHeightScale(state,500,undefined),/module scale/);assert.throws(()=>nativeVehicleLoadHeightScale(state,()=>[NaN]),/Float array/);assert.throws(()=>nativeVehicleLatchHeightScaleBase(nativeVehicleHeightScaleState(),{isReady:()=>true,getValue:()=>Infinity}),/base-height/);
});
