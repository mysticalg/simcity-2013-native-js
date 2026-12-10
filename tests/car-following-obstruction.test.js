import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarFollowingObstruction} from '../src/car-following-obstruction.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-following-obstruction.json',import.meta.url)));
test('512 complete original following-car queries retain ordinary, entry and temporary-curve horizons and rear extents',()=>{
 assert.equal(fixture.cases.length,512);
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),state={distance2a4:r.distance2a4,primary:r.samples.map(samples=>({samples}))},output={value:r.initialOutput};
  const distance=nativeCarFollowingObstruction(state,{previousParameter:r.roadParameter},r.actor,r.ahead,r.aheadId,r.parameter,r.path,r.direction,output);
  assert.deepEqual({distance,output:output.value},row.expected,'whole original following-car query '+index);
 }
});
test('missing actual leading-actor rear geometry cannot become an invented following distance',()=>{
 const r=fixture.cases[0].input;assert.throws(()=>nativeCarFollowingObstruction({distance2a4:r.distance2a4},{previousParameter:r.roadParameter},r.actor,{},r.aheadId,r.parameter,0,0,{value:-1}),/following-car state/);
});
