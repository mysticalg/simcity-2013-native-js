import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {countNativeUnitMapOperations,applyNativeUnitMapOperations} from '../src/unit-map-operations.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/native-unit-map-operations.json',import.meta.url)));
const owned=rows=>new Map(rows.map(row=>[row.resource,{...row,values:new Int32Array(row.values),total:BigInt(row.total)}]));
test('map resource eligibility and mutation match 192 complete original function executions',()=>{
 assert.equal(reference.cases.length,192);
 for(const row of reference.cases){
  const maps=owned(row.maps),result=countNativeUnitMapOperations(row.operations,maps,row.spans,row.maxApply);assert.deepEqual(result,{count:row.count,available:row.available});
  applyNativeUnitMapOperations(row.operations,maps,row.spans,row.apply,{max:row.maxApply});
  for(const expected of row.after){const map=maps.get(expected.resource);assert.deepEqual([...map.values],expected.values);assert.equal(map.total.toString(),expected.total);assert.equal(map.revision,expected.revision);}
 }
});
test('missing map owners, malformed spans and unsupported limited writes cannot partially mutate maps',()=>{
 const maps=owned([{resource:1,width:2,height:1,capacity:10,values:[5,5],total:'10',revision:0}]),operations=[{resource:1,input:0,output:1}],before=[...maps.get(1).values];
 assert.throws(()=>applyNativeUnitMapOperations(operations,maps,[[0,0,3]],1),/span/);
 assert.throws(()=>applyNativeUnitMapOperations(operations,new Map(),[[0,0,2]],1),/owned map/);
 assert.throws(()=>applyNativeUnitMapOperations(operations,maps,[[0,0,2]],1,{max:1}),/limited native map distribution/);
 assert.deepEqual([...maps.get(1).values],before);assert.equal(maps.get(1).revision,0);
});
