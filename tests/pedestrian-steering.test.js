import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativePedestrianSteeringAcceleration}from'../src/pedestrian-steering.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-velocity.json'));
test('walker steering response and directional caps match512 whole original73a430 executions',()=>{
 assert.equal(fixture.steeringRoutine,'0073a430');assert.equal(fixture.steeringCases.length,512);
 for(const row of fixture.steeringCases)assert.deepEqual(nativePedestrianSteeringAcceleration(row.actor,row.desired,row.initialMotion),row.acceleration);
});
test('walker zero-force branch uses actual captured defaults and invalid response time is rejected',()=>{
 const actor={flags:0,attribute34:1,attribute38:2,velocity78:0,velocity7c:0,field140:1};assert.deepEqual(nativePedestrianSteeringAcceleration(actor,[0,0]),[0,0]);assert.throws(()=>nativePedestrianSteeringAcceleration({...actor,field140:0},[1,0]));
});
