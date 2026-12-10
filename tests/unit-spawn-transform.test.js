import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSpawnUnitTransform} from '../src/unit-spawn-transform.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-spawn-transform.json',import.meta.url)));
test('Unit birth transform matches280 unchanged native spawn branches and full source copies',()=>{
 assert.equal(fixture.cases.length,280);
 for(const row of fixture.cases){const original=structuredClone(row.source);assert.deepEqual(nativeSpawnUnitTransform(row.source,row.offset,row.targetSize,row.playCell),row.expected);assert.deepEqual(row.source,original);}
});

test('Unit birth transform covers both original target units for every saved regional marker',()=>{
 const actual=fixture.cases.filter(row=>row.site!==undefined);
 assert.equal(actual.length,40);
 assert.equal(new Set(actual.map(row=>row.site)).size,10);
 for(const target of ['a9c0518d','0bae5713'])assert.equal(actual.filter(row=>row.spawnUnit===target).length,20);
 for(const row of actual){assert.equal(row.source.flags,14);assert.equal(row.source.revision,0);assert.equal(row.source.scale,1);assert.equal(row.targetSize,5);}
});
