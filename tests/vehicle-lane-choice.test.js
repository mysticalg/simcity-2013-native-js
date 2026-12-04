import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleLaneChoice}from'../src/vehicle-lane-choice.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-lane-choice.json',import.meta.url)));
test('lane choice matches 384 complete original executions including actual cached-path lookup without hooks',()=>{assert.equal(source.routine,'00720a60');assert.equal(source.cachedPathLookup,'0071e1e0');assert.equal(source.cases.length,384);for(const[index,row]of source.cases.entries())assert.equal(nativeVehicleLaneChoice(row.input),row.expected,`original lane choice ${index}`);});
test('original transition bytes preserve proportional, shifted and clamped mappings rather than one generic lane match',()=>{
 const input={lane:2,routeIndex:0,transition:1,current:{laneCount:4,flags:8},next:{laneCount:2,flags:8}};
 assert.equal(nativeVehicleLaneChoice(input),1);assert.equal(nativeVehicleLaneChoice({...input,next:{...input.next,flags:0}}),1);
 assert.equal(nativeVehicleLaneChoice({...input,lane:1}),0);assert.equal(nativeVehicleLaneChoice({...input,lane:1,next:{...input.next,flags:0}}),1);
 assert.equal(nativeVehicleLaneChoice({...input,transition:3,lane:3}),1);assert.equal(nativeVehicleLaneChoice({...input,transition:3,lane:1}),0);
 assert.equal(nativeVehicleLaneChoice({...input,current:{laneCount:1,flags:0},next:{laneCount:3},lane:0}),1);
});
test('the cache boundary and unchanged transition branches do not demand unused profiles or invent missing ones',()=>{
 assert.equal(nativeVehicleLaneChoice({lane:6,routeIndex:11}),3);assert.equal(nativeVehicleLaneChoice({lane:-1,routeIndex:0,transition:0}),0);assert.equal(nativeVehicleLaneChoice({lane:3,routeIndex:0,transition:255}),3);
 assert.equal(nativeVehicleLaneChoice({lane:3,routeIndex:0,transition:2,next:{laneCount:2}}),1);
 assert.throws(()=>nativeVehicleLaneChoice({lane:1,routeIndex:0,transition:3,next:{laneCount:2}}),/lane-count/);
});
