import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarOppositeJunctionKind,nativeCarPairedJunctionPath} from '../src/car-junction-waiting.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-pairs.json',import.meta.url)));
test('paired junction kind and encoded path lookups match 192 complete original executions',()=>{
 for(const [index,row]of source.cases.entries()){
  const {node,path,record}=row.input,manager={nodes:new Map([[17,record]])};
  assert.equal(nativeCarOppositeJunctionKind(manager,node,path),row.expected.kind,'source paired-kind '+index);
  assert.equal(nativeCarPairedJunctionPath(manager,node,path),row.expected.paired,'source paired-path '+index);
 }
});
