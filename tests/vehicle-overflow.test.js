import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleLaneTravel,nativeVehicleLaneMotion} from '../src/vehicle-lane-motion.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-overflow.json',import.meta.url)));
test('32 original road-end updates preserve exact continuation distance and cursor/timer state',()=>{
 assert.equal(source.cases.length,32);
 assert.deepEqual(source.providerBoundaries,['00728e30','0072acd0']);
 for(const row of source.cases){
  const {overflow,...motion}=nativeVehicleLaneTravel(row.input);
  assert.deepEqual(motion,row.expected);
  assert.deepEqual(row.continuation,[{path:0,direction:row.input.direction,overflow}]);
  assert.ok(overflow>0);
  assert.throws(()=>nativeVehicleLaneMotion(row.input),/transition state/);
 }
});
