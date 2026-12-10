import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeConstructCorePeriods,nativeCorePeriodsFromClock,nativeSetCorePeriods} from '../src/native-core-periods.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url))),fixture=read('./fixtures/native-core-period-construction.json');
test('core period registration table fill matches48original unrolled/tail/native property cases',()=>{
 assert.equal(fixture.cases.length,48);for(const row of fixture.cases)assert.deepEqual(nativeConstructCorePeriods(row.source),row.expected);
});
test('configured original clock creates its actual ordered four-period registry and native day fraction',()=>{
 const source=read('../assets/rules/clock.json'),state=nativeCorePeriodsFromClock(source);assert.deepEqual(state.keys,source.periods.map(row=>parseInt(row.id,16)));assert.equal(state.keys.length,4);assert.equal(state.factors[0],Math.fround(1/1440));assert.equal(state.fractions[0],source.periods[0].phase);nativeSetCorePeriods(state,1);assert.ok(state.fractions[0]>source.periods[0].phase);
});
