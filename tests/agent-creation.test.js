import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {runUnitRule} from '../src/unit-rules.js';
import {createTransactionInventory,runCreateAgentRule} from '../src/transactions.js';
const source=JSON.parse(readFileSync('assets/rules/agent-creation-source.json'));
const selected=source.matches.find(row=>row.rule.id===source.selectedRule),rule=selected.rule;
const patrol=source.identities.PatrolPoint,enabled=source.identities.FrenchPatrolCarEnabled;
const declaration=source.globalDeclarations[0];
const globals=()=>new ResourceBins([[enabled,declaration.amount,declaration.capacity]]);
const enable=source.lifecycle.FrenchPoliceLot_EnableFrenchPatrolCarOnCreate;
const disable=source.lifecycle.FrenchPoliceLot_DisableFrenchPatrolCarOnDestroy;
const snapshot=bins=>structuredClone([...bins.bins]);
const fnv=name=>{let hash=0x811c9dc5;for(const letter of name.toLowerCase()){hash=Math.imul(hash,0x01000193)>>>0;hash^=letter.charCodeAt(0)}return hash>>>0};

test('four original readable createAgent targets match compiled transport identities, retaining guarded send actions',()=>{
 assert.equal(source.matches.length,4);
 for(const match of source.matches){
  assert.equal(match.rule.raw[0],fnv(match.name));
  assert.equal(match.rule.transportId,fnv(match.entryName));
  assert.equal(match.rule.raw[34],match.rule.transportId);
  assert.equal(match.command,'options -createAgent '+match.entryName);
  assert.ok(match.sourceLine>0);assert.match(match.source.sha256,/^[0-9a-f]{64}$/);
  assert.match(match.compiledSource.sha256,/^[0-9a-f]{64}$/);
 }
 assert.equal(selected.name,'PoliceLotR1_LoadFrenchPatrolCar');assert.equal(rule.id,'c9c95996');
 assert.equal(rule.transportId,0xb67b1f5b);assert.equal(rule.scopes.nearby[0].output,4);
 assert.ok(selected.readableCommands.includes('agent PatrolPoint out $NumberOfPatrolPoints'));
 assert.equal(source.dispatchRule.id,rule.onSuccessRule);
 assert.equal(source.dispatchRule.raw[1],0x80000000);
 assert.equal(source.dispatchSource.sha256,JSON.parse(readFileSync('assets/rules/wind.json')).source.sha256);
 assert.ok(source.matches.filter(m=>m!==selected).every(m=>m.rule.transports.length>0));
 assert.deepEqual(declaration,{resource:enabled,capacity:2147483647,amount:0,index:0,
  source:declaration.source});
 assert.equal(declaration.source.tgi,'00b1b104:47efc700:b0ae31bd');
 assert.equal(source.prototypeSources['00b1b104:47efc600:b67b1f5b'].package,'SimCityDLCParis-Scripts_276985846.package');
 assert.equal(source.prototypeSources['00b1b104:48e0c600:905d2917'].package,'SimCity-Scripts_287520926.package');
});

test('original enable counter and creation rule load four points into an independent original patrol prototype',()=>{
 const global=globals(),context={global},before=structuredClone(source);
 assert.equal(runUnitRule(enable,context).ok,true);assert.equal(global.get(enabled).amount,1);
 const nearby=new ResourceBins([[patrol,90,100]]),local=new ResourceBins([[patrol,70,100]]);
 const result=runCreateAgentRule(rule,{global,nearby,local},source);
 assert.equal(result.ok,true);assert.equal(result.applied,1);assert.equal(result.nextRule,'d338a6d5');
 assert.equal(result.transaction.entry,0xb67b1f5b);assert.equal(result.transaction.handler,0x54abdf8c);
 assert.equal(result.transaction.bins.bins.size,15);
 assert.deepEqual(result.transaction.bins.get(patrol),{amount:4,capacity:100});
 assert.equal(global.get(enabled).amount,1);assert.equal(nearby.get(patrol).amount,90);assert.equal(local.get(patrol).amount,70);
 assert.deepEqual(result.changes.map(c=>c.scope),['agent','global']);
 assert.throws(()=>runUnitRule(source.dispatchRule,{global,agent:result.transaction.bins}),/connected-unit topology/,
  'creating a transaction does not establish the following connected-unit gate');
 for(const row of source.transports.b67b1f5b.bins){
  if(row.resource!==patrol)assert.deepEqual(result.transaction.bins.get(row.resource),{amount:row.amount,capacity:row.capacity});
 }
 assert.deepEqual(source,before,'execution does not erase creation fields or mutate original prototypes');
});

test('disabled original counter rejects load without exposing a transaction or changing inventories',()=>{
 const global=globals(),before=snapshot(global);
 const result=runCreateAgentRule(rule,{global},source);
 assert.equal(result.ok,false);assert.equal(result.applied,0);assert.equal(result.nextRule,'00000000');
 assert.equal(result.transaction,null);assert.deepEqual(snapshot(global),before);
 assert.equal(runUnitRule(enable,{global}).ok,true);
 assert.equal(runUnitRule(disable,{global}).ok,true);
 assert.equal(global.get(enabled).amount,0);
 assert.equal(runCreateAgentRule(rule,{global},source).transaction,null);
});

test('repeated explicit creations do not reuse the previous inventory or consume the enable counter',()=>{
 const global=globals();runUnitRule(enable,{global});
 const first=runCreateAgentRule(rule,{global},source),second=runCreateAgentRule(rule,{global},source);
 assert.notEqual(first.transaction.bins,second.transaction.bins);
 first.transaction.bins.get(patrol).amount=17;
 assert.equal(second.transaction.bins.get(patrol).amount,4);
 assert.equal(createTransactionInventory(source,rule.transportId).bins.get(patrol).amount,0);
 assert.equal(global.get(enabled).amount,1);
});

test('creation cannot replace an existing transaction, bypass other actions, or invent missing prototypes',()=>{
 const global=globals();runUnitRule(enable,{global});const before=snapshot(global);
 for(const agent of [undefined,new ResourceBins()])assert.throws(()=>runCreateAgentRule(rule,{global,agent},source),/unbound/);
 assert.throws(()=>runCreateAgentRule(rule,Object.create({agent:new ResourceBins()}),source),/unbound/);
 assert.throws(()=>runCreateAgentRule(rule,{global},{format:1,transports:{}}),/Missing original/);
 const empty=structuredClone(source);empty.transports.b67b1f5b.bins=[];
 assert.throws(()=>runCreateAgentRule(rule,{global},empty),/output-derived/);
 for(const match of source.matches.filter(m=>m!==selected))assert.throws(()=>runCreateAgentRule(match.rule,{global},source),/Unsupported/);
 for(const change of [r=>r.raw[1]|=0x1000000,r=>r.raw[34]=1,r=>r.maxApply=0,r=>r.raw[32]=1,r=>r.propertyOperations.push({opId:10})]){
  const invalid=structuredClone(rule);change(invalid);
  assert.throws(()=>runCreateAgentRule(invalid,{global,floatProperties:{}},source),/Unsupported/);
 }
 const transaction=createTransactionInventory(source,rule.transportId);
 assert.throws(()=>runUnitRule(rule,{global,agent:transaction.bins}),/Unsupported/,'bare executor still rejects unfulfilled creation');
 assert.deepEqual(snapshot(global),before);assert.equal(transaction.bins.get(patrol).amount,0);
});
