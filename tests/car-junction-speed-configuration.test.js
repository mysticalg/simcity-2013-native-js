import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarJunctionSpeedConfiguration} from '../src/car-junction-speed-configuration.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-junction-speed-configuration.json',import.meta.url)));
test('actual junction-speed defaults and typed overrides match 128 original constructor/loader executions',()=>{
 for(const row of fixture.cases){
  const calls=[],owner=row.properties===null?null:{get(id){calls.push(id);return row.properties[id.toString(16).padStart(8,'0')];}};
  assert.deepEqual(nativeCarJunctionSpeedConfiguration(owner),row.expected);
  assert.deepEqual(calls,row.queries);
 }
});
