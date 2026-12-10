import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitPlacementFrame,nativeCityLotPlacementFrame,nativeCityLotUnitFrame,nativeCityLotFrameProvider} from '../src/native-city-lot-frame.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-city-lot-frame.json',import.meta.url)));
const equal=(actual,expected)=>{for(const key of ['flags','revision','scale'])assert.equal(actual[key],expected[key]);for(const key of ['position','axes'])for(let i=0;i<expected[key].length;i++){const a=actual[key][i],b=expected[key][i];assert.ok(Math.abs(a-b)<=Math.max(1e-5,Math.abs(b)*2e-6),`${key}[${i}]: ${a} != ${b}`);}};
test('102 whole original present placement reads, flattening and Unit world compositions',()=>{
 assert.equal(fixture.cases.length,102);
 for(const row of fixture.cases){equal(nativeCityLotPlacementFrame(row.asset),row.expected.placement);equal(nativeCityLotUnitFrame(row.lot,row.asset,row.height),row.expected.world);}
});
test('24 whole original absent-property constructors consume actual or explicit source globals',()=>{
 assert.equal(fixture.absentCases.length,24);for(const row of fixture.absentCases)equal(nativeUnitPlacementFrame(null,row.defaults),row.expected.placement);
 equal(nativeUnitPlacementFrame(null),fixture.absentCases[0].expected.placement);
});
test('actual lot frame owner requires current asset and terrain instead of fallback placement',()=>{
 const row=fixture.cases[0],lot={...row.lot,asset:row.asset.id},record={asset:row.asset.id};let sampled;
 const owner=nativeCityLotFrameProvider([row.asset],(x,y)=>{sampled=[x,y];return row.height;});equal(owner(lot,record),row.expected.world);assert.deepEqual(sampled,[lot.x,lot.y]);
 assert.throws(()=>owner(lot,{asset:'wrong'}),/current residential asset/);
 assert.throws(()=>nativeCityLotUnitFrame(row.lot,row.asset,undefined),/terrain height/);
 assert.throws(()=>nativeCityLotPlacementFrame({placement:[]}),/placement declaration/);
 assert.throws(()=>nativeCityLotPlacementFrame({placement:[{flags:6,matrix:Array(12).fill(0)}]}),/placement declaration/);
});
