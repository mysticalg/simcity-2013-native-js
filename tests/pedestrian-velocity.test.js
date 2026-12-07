import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeStepPedestrianVelocity}from'../src/pedestrian-velocity.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-velocity.json'));
test('walker acceleration/clamp matches512 complete original SSE executions including flag modes and minimum delta',()=>{
 assert.equal(fixture.routine,'0073d280');assert.equal(fixture.cases.length,512);
 for(const row of fixture.cases){const actor={...row.actor};nativeStepPedestrianVelocity(actor,row.delta,row.mode);assert.deepEqual([actor.velocity78,actor.velocity7c],row.velocity);for(const key of['flags','acceleration70','acceleration74','maxSpeed144'])assert.equal(actor[key],row.actor[key]);}
});
test('walker velocity rejects missing owned fields before mutation',()=>{
 const actor={flags:0,acceleration70:1,acceleration74:0,velocity78:1,velocity7c:0,maxSpeed144:1.2};
 for(const [key,value]of[['flags',-1],['acceleration70',NaN],['maxSpeed144',undefined]]){const source={...actor,[key]:value};assert.throws(()=>nativeStepPedestrianVelocity(source,.016,0));assert.equal(source.velocity78,1);assert.equal(source.velocity7c,0);}
});
