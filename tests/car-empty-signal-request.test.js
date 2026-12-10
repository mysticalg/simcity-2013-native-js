import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarRequestEmptySignalPhase} from '../src/car-junction-waiting.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-empty-signal-request.json',import.meta.url)));
test('empty-junction signal requests match 256 complete original two-phase state changes',()=>{
 for(const [index,row]of source.cases.entries()){
  const phases=structuredClone(row.input.phases),manager={nodes:new Map([[17,{signalPhases:phases}]])};
  nativeCarRequestEmptySignalPhase(manager,row.input.node,row.input.path);assert.deepEqual(phases,row.expected,'original request '+index);
 }
});
