import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarSpawnDirection} from '../src/car-spawn-direction.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-spawn-direction.json',import.meta.url)));
test('spawn side matches complete original tangent/position choices across straight, curved, degenerate and reversed-hand traffic',()=>{
 assert.equal(source.cases.length,420);
 for(const [index,row]of source.cases.entries()){
  const {controls,parameter,sourcePosition,leftHandTraffic}=row.input;
  assert.equal(nativeCarSpawnDirection(controls,parameter,sourcePosition,leftHandTraffic),row.expected,'original spawn '+index);
 }
});
test('spawn selection requires actual finite source geometry and an explicit traffic side',()=>{
 const {controls,parameter,sourcePosition}=source.cases[0].input;
 assert.throws(()=>nativeCarSpawnDirection(controls,parameter,sourcePosition),/handedness/);
 assert.throws(()=>nativeCarSpawnDirection(controls,parameter,[NaN,0,0],false),/position/);
 assert.throws(()=>nativeCarSpawnDirection([],parameter,sourcePosition,false),/cubic/);
});
