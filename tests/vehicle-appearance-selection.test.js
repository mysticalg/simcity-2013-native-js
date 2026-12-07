import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSelectIndexedVehicleModel,nativeVehiclePaintParameters,nativeVehicleAppearanceSelection} from '../src/vehicle-appearance-selection.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-appearance-selection.json',import.meta.url)));

test('indexed vehicle visibility and LOD selection match 640 original executions including zero/unsorted thresholds',()=>{
 assert.equal(fixture.cases.length,640);
 for(const {input:r,modelIndex}of fixture.cases)assert.equal(nativeSelectIndexedVehicleModel(r.appearance,r.frame,r.camera,r.scales),modelIndex,JSON.stringify(r));
});

test('scene paint/misc parameters match all 256 original byte values and both Vehicle predicates',()=>{
 assert.equal(fixture.paintCases.length,512);
 for(const row of fixture.paintCases)assert.deepEqual(nativeVehiclePaintParameters(row.byte,row.predicate),row.misc);
 assert.throws(()=>nativeVehiclePaintParameters(undefined,true),/paint byte/);assert.throws(()=>nativeVehiclePaintParameters(7,undefined),/predicate/);
});

test('original generic car mesh table uses recovered LOD inputs with strict culling and no guessed model/paint fallback',()=>{
 const catalog=JSON.parse(readFileSync(new URL('../assets/traffic/catalog.json',import.meta.url))),appearance=nativeVehicleAppearanceSelection(catalog),camera=[0,0,0],scales={visibilityScale:1,lodScale:1};
 assert.deepEqual(appearance,{modelCount:4,thresholds:[300,600,1000],maximumDistance:4000});
 for(const [distance,expected]of [[0,0],[299,0],[300,1],[599,1],[600,2],[999,2],[1000,3],[3999,3],[4000,null]])assert.equal(nativeSelectIndexedVehicleModel(appearance,{flags:4,position:[distance,0,0]},camera,scales),expected);
 assert.equal(nativeSelectIndexedVehicleModel(appearance,{flags:0,position:[0,0,0]},camera,scales),null);
 assert.throws(()=>nativeVehicleAppearanceSelection({...catalog,selection:undefined}),/selection catalogue/);
 assert.throws(()=>nativeSelectIndexedVehicleModel(appearance,{flags:4,position:[0,0,0]},camera),/scales/);
});
