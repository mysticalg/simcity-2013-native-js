import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRoadNodeOppositePaths,nativeVehicleNodePathPredicate} from '../src/vehicle-node-path-predicate.js';

test('opposite through-pairs and direction/family predicates match192 complete original compositions',()=>{
 const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-node-path-predicate.json',import.meta.url)));
 for(const{input,expected}of source.cases){
  const manager={nodes:new Map(input.present?[[input.node,{throughPairs:input.throughPairs,records:input.records}]]:[]),
   graph:{paths:input.paths.map((path,nodeRecord)=>({nodes:path.nodes,nodeRecord})),nodeKinds:input.paths.map(path=>path.kind)},
   nodePathFamilyMask:input.mask,definitions:{get:kind=>({properties:{get:id=>{assert.equal(id,0x0f9b2e0f);return input.properties[kind]??null;}}})}};
  assert.deepEqual(nativeRoadNodeOppositePaths(manager,input.node,input.path),expected.pair);
  assert.equal(nativeVehicleNodePathPredicate(manager,input.node,input.path),expected.predicate);
 }
});

test('an absent original node/opposite pair takes the actual true branch without manufacturing direction properties',()=>{
 assert.equal(nativeVehicleNodePathPredicate({nodes:new Map()},3,10),true);
 const manager={nodes:new Map([[3,{throughPairs:[[-1,-1],[-1,-1]],records:[]}]])};
 assert.equal(nativeVehicleNodePathPredicate(manager,3,10),true);
});
