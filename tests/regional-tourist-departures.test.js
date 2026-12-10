import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {createTransactionInventory} from '../src/transactions.js';
import {runImmigrationDeparture} from '../src/immigration-departures.js';
const definitions=JSON.parse(readFileSync(new URL('../assets/rules/regional-population.json',import.meta.url)));
const families=[['72508af3','11406f22'],['72508af0','748daf33'],['72508af1','0dda7568']];
function inputs(rule,amount,reachable){
 const context={local:new ResourceBins([[0xa7f15ae3,amount,1]]),global:new ResourceBins([[0x179b6037,1,100]])};
 const transactions=[];let bound=null,tests=0;
 const services={definitions,boundTransaction:()=>bound,setBoundTransaction:value=>{bound=value;},requestCompletion:()=>assert.fail('No old binding exists'),
  createTransaction:id=>{const tx={...createTransactionInventory(definitions,id),id:transactions.length};transactions.push(tx);return tx;},
  sendTransaction:()=>true,canReach:source=>{assert.equal(source.agentTests.length,2);tests++;return reachable;},
 };
 return{context,services,transactions,get tests(){return tests;},get bound(){return bound;}};
}
test('six original tourism roots retain both destination tests and transfer their own global token into their declared payload',()=>{
 for(const family of families)for(const[index,id]of family.entries()){
  const rule=definitions.rules[id],state=inputs(rule,index,true),result=runImmigrationDeparture(rule,state.context,state.services);
  assert.equal(result.ok,true);assert.equal(result.applied,1);assert.equal(state.tests,1);
  assert.equal(state.transactions.length,1);assert.equal(state.context.global.get(0x179b6037).amount,0);
  assert.equal(state.context.local.get(0xa7f15ae3).amount,index);
  assert.equal(state.transactions[0].entry,rule.transportId);
  assert.equal(state.transactions[0].bins.get(rule.transportId).amount,1);
  assert.equal(state.bound,null);
 }
});
test('unreachable tourism destinations preserve the original token and allocate no vehicle',()=>{
 for(const family of families)for(const[index,id]of family.entries()){
  const rule=definitions.rules[id],state=inputs(rule,index,false),result=runImmigrationDeparture(rule,state.context,state.services);
  assert.equal(result.ok,false);assert.equal(result.reason,'agent-tests');assert.equal(state.tests,1);
  assert.equal(state.context.global.get(0x179b6037).amount,1);assert.equal(state.transactions.length,0);
 }
});
