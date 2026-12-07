import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeInitializeCarShapeTable,nativeCarShapeInputs} from '../src/car-shape-table.js';
const inputBytes=readFileSync(new URL('../assets/rules/car-shape-properties.json',import.meta.url)),catalog=JSON.parse(inputBytes),fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-shapes.json',import.meta.url)));
test('shape table matches 98 original producer/resize cases, including all 342 installed transport inputs',()=>{
 assert.equal(fixture.cases.length,98);assert.equal(fixture.installedInputSha256,createHash('sha256').update(inputBytes).digest('hex'));
 for(const [index,row]of fixture.cases.entries()){
  const state={shapes:structuredClone(row.input.initial)},calls=[];
  const container=(props,tag)=>props===null?null:{get(key){calls.push([...tag,key]);return props[key.toString(16).padStart(8,'0')]??null;}};
  const entries=row.input.entries.map((entry,i)=>({properties:container(entry.properties,['simulation',i]),visualProperties:container(entry.visualProperties,['visual',i])}));
  const shapes=nativeInitializeCarShapeTable(state,entries.length,container(row.input.globalProperties,['global']),{getEntry(i){calls.push(['entry',i]);return entries[i];}});
  assert.equal(shapes,state.shapes);assert.deepEqual({shapes,calls},row.expected,'original shape table '+index);
 }
});
test('generic car uses its installed typed parameters and original visual bounding box',()=>{
 const inputs=nativeCarShapeInputs(catalog,['40e0c600:66b91bdf']),state={shapes:[]};
 nativeInitializeCarShapeTable(state,inputs.count,inputs.globalProperties,inputs);
 const shape=state.shapes[0];assert.deepEqual(shape.attribute34,[1000,50]);assert.deepEqual(shape.attribute38,[1800,50]);assert.equal(shape.competition38,1);
 assert.deepEqual(shape.range,catalog.entries['40e0c600:66b91bdf'].visualProperties['00f9efba'].value[0].reduce((rows,value,i)=>{rows[i<3?0:1].push(value);return rows;},[[],[]]));
 assert.equal(shape.field30,shape.range[1][1]);assert.equal(shape.field34,shape.range[0][1]);assert.equal(shape.field10,1);assert.equal(shape.field14,1);
});
test('the catalogue adapter preserves supplied registry order and rejects unknown definitions',()=>{
 const keys=['40e0c600:66b91bdf',...Object.keys(catalog.entries).filter(key=>key!=='40e0c600:66b91bdf').slice(0,2)].reverse(),inputs=nativeCarShapeInputs(catalog,keys);
 for(const [index,key]of keys.entries())assert.equal(inputs.getEntry(index).properties.get(0x0c52409e),catalog.entries[key].properties['0c52409e']);
 assert.throws(()=>nativeCarShapeInputs(catalog,['missing']),/registry/);
});
