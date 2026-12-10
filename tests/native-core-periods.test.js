import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSetCorePeriods,nativeAdvanceCorePeriods} from '../src/native-core-periods.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-periods.json',import.meta.url)));
test('core absolute/frame period state matches512whole native SSE executions including unsigned tick conversion',()=>{
 assert.equal(fixture.cases.length,512);
 for(const row of fixture.cases){const state=structuredClone(row.state);if(row.mode==='absolute')nativeSetCorePeriods(state,row.tick);else nativeAdvanceCorePeriods(state,row.delta);assert.deepEqual({fractions:state.fractions,cycles:state.cycles},row.expected,JSON.stringify({mode:row.mode,tick:row.tick,delta:row.delta}));assert.deepEqual(state.factors,row.state.factors);assert.deepEqual(state.phases,row.state.phases);}
});
