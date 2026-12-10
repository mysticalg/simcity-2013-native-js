import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitPeriodicEligible,nativeUnitPeriodicPriority} from '../src/unit-periodic-eligibility.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-periodic-eligibility.json',import.meta.url)));
test('Unit clock/window/chance/active gating and candidate key match320whole original phase cases',()=>{
 assert.equal(fixture.cases.length,320);
 for(const row of fixture.cases){const clock=[...row.clock],core=structuredClone(row.core),random={word:row.seed},eligible=nativeUnitPeriodicEligible(clock,row.schedule,row.rule,core,{unitIndex:row.unitIndex,createdTick:row.createdTick,stateByte67:row.stateByte67,randomState:random}),queue=eligible?[{priority:nativeUnitPeriodicPriority(row.schedule.priority,row.cacheWord),unit:row.unitIndex,instance:0,stamp:19}]:[];assert.deepEqual({clock,chanceWord:core.chanceWord,randomWord:random.word,queue},row.expected,JSON.stringify({tick:core.word17a0,clock:row.clock,flags:row.rule.raw[1],chance:row.schedule.chance}));}
});
