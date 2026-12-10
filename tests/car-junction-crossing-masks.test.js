import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarJunctionCrossingMasks} from '../src/car-junction-crossing-masks.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-crossing-masks.json',import.meta.url)));
test('crossing-mask producer matches384 original graph and original CRT compositions',()=>{
 for(const[index,row]of source.cases.entries()){
  const v=row.input,geometry={nodes:new Map(v.knownNodes.map(id=>[id,{}]))};
  assert.deepEqual(nativeCarJunctionCrossingMasks(v.graph,v.path,geometry,v.leftHandTraffic),row.expected,'crossing masks'+index);
 }
});
