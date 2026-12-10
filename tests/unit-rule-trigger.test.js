import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePrepareUnitRuleTrigger,nativeUnitRuleTriggerDue} from '../src/unit-rule-trigger.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-rule-trigger.json',import.meta.url)));
test('Unit trigger initialization/jitter/due/count match512complete original operations and real core/RNG callees',()=>{
 assert.equal(fixture.cases.length,512);
 for(const row of fixture.cases){const clock=[...row.clock],random={word:row.seed},due=row.mode==='due'?nativeUnitRuleTriggerDue(clock,row.schedule,row.rule,row.core,row.unit,row.createdTick,random):(nativePrepareUnitRuleTrigger(clock,row.schedule,row.rule,row.core,row.unit,row.createdTick,random),null);assert.deepEqual({clock,randomWord:random.word,due},row.expected,JSON.stringify({mode:row.mode,unit:row.unit,created:row.createdTick,tick:row.core.word17a0,flag:row.rule.raw[1]}));}
});
