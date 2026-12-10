import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCoreTransportScene} from '../src/core-transport-scene.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-transport-scene.json',import.meta.url)));
test('426 whole original global scene entry selections preserve typed override, property presence, raw Bool and absent appearance',()=>{
 assert.equal(fixture.cases.length,426);
 for(const row of fixture.cases){const lookups=[];assert.deepEqual(nativeCoreTransportScene(row.visual,key=>{lookups.push(key);return row.lookupResult;}),row.expected);assert.deepEqual(lookups,row.lookups);}
 const actual=fixture.cases.find(row=>row.name.endsWith(':2eda920c'));assert.ok(actual);assert.deepEqual(actual.expected,{appearance:-1,enabledByte:1});assert.deepEqual(actual.lookups,[]);assert.deepEqual(nativeCoreTransportScene(actual.visual),actual.expected);
 assert.throws(()=>nativeCoreTransportScene(null),/property owner/);
});
