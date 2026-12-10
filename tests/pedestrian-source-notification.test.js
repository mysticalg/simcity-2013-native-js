import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeNotifyPedestrianSourceAttached}from'../src/pedestrian-source-notification.js';
import{nativePedestrianTuningSource}from'../src/pedestrian-tuning.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-source-notification.json'));
test('ordinary walker private flags/speed/motion/reference matches96 whole73e380 executions including actual road RNG',()=>{
 assert.equal(fixture.cases.length,96);assert.equal(fixture.tuningCaptureSha256,nativePedestrianTuningSource.sourceReceiptSha256);
 for(const row of fixture.cases){const actor={field130:0,field68:0,flags:row.initialFlags},state={actors:new Map(row.present?[[3,actor]]:[]),roadRandom:{word:row.seed}};assert.equal(nativeNotifyPedestrianSourceAttached(state,{queueIdentity:row.queueIdentity,maxSpeed:row.maxSpeed},3,row.sourceUnit,{unitReference:unit=>{assert.equal(unit,row.sourceUnit);return row.reference;}}),row.present);if(row.present)for(const[key,value]of Object.entries(row.output))assert.deepEqual(actor[key],value);assert.equal(state.roadRandom.word,row.randomWord);}
});
