import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCircleMapRegion,nativeWorldCircleMapRegion,specializeUnitMapRegion} from '../src/unit-map-regions.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/native-unit-map-regions.json',import.meta.url)));
test('map circle spans match 320 complete original rasterizer executions',()=>{
 assert.equal(reference.circleCases.length,320);
 for(const row of reference.circleCases)assert.deepEqual(nativeCircleMapRegion(row.center,row.radius,row.width,row.height),row.spans,JSON.stringify(row));
});
test('world Unit placement and actual PlayCell match 160 whole original scalar-circle builders',()=>{
 assert.equal(reference.worldCases.length,160);
 for(const row of reference.worldCases)assert.deepEqual(nativeWorldCircleMapRegion(row.position,row.radius,row.playCell,row.width,row.height),row.spans,JSON.stringify(row));
});
test('map-region Int32 specialization matches all 27 original type/absence/clamping cases',()=>{
 assert.equal(reference.selectorCases.length,27);
 const rule={raw:Array(36).fill(0),propertyOperations:[{opId:15,property:0x0a7bb624,multiplier:1,addend:0,data32:0,data16:0,data8:0}]};rule.raw[14]=1;
 for(const row of reference.selectorCases){const properties=row.present&&row.propertyType===9?{'0a7bb624':row.value}:{};const result=specializeUnitMapRegion(rule,properties,{complete:true});assert.equal(result.raw[14],row.expected);assert.equal(rule.raw[14],1);assert.deepEqual(result.propertyOperations,[]);}
});
test('incomplete Int32 state and invalid map geometry remain explicit errors',()=>{
 assert.throws(()=>nativeCircleMapRegion([0,0],.1,128,128),/bounded circle/);
 assert.throws(()=>specializeUnitMapRegion({raw:Array(36).fill(0),propertyOperations:[{opId:15,property:1,multiplier:1,addend:0,data32:0,data16:0,data8:0}]},{}),/Incomplete native Int32/);
});
