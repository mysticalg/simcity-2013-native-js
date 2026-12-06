import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeFreeformFit} from '../src/road-freeform-fit.js';
test('complete original freeform fitter outputs match the captured executable',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-freeform-fit.json',import.meta.url)));
 for(const [i,row]of fixture.cases.entries())assert.deepEqual(nativeFreeformFit(row.points,row.settings),row.expected,`native case ${i}`);
});
