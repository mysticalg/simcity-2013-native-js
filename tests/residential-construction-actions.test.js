import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {createTransactionInventory} from '../src/transactions.js';
import {nativeQueueCoreTransactionCompletion} from '../src/deferred-transaction-dispatch.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
import {countResidentialConstructionRule,runResidentialConstructionRule,nativeSendRuleTransaction,nativeQueueBoundRuleTransaction} from '../src/residential-construction-actions.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url))),fixture=json('tests/fixtures/native-residential-construction.json'),definition=json('assets/rules/residential-construction.json');
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]),{allowOverCapacity:true}),snapshot=bins=>[...bins.bins].map(([resource,bin])=>({resource,...bin}));
const aliases=nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),'2c59d37e-e5bc6ecd');
test('twelve construction programs match240 original eligibility/application/queue executions',()=>{
 assert.equal(fixture.cases.length,240);
 for(const row of fixture.cases){
  const original=definition.rules[row.rule],soundEvents=[],context={local:make(row.initialLocal),localFlags:BigInt(row.initialFlags),completeFloatProperties:true,floatProperties:{},completeKeyProperties:true,keyProperties:{'0d02d846':[row.keyReplacement,0,0]},unitSoundAliases:aliases,dispatchSoundEvent:(event,meta)=>soundEvents.push({event,meta}),emitEvent:()=>{},unitPropertyView:{selector:0,alternateGroup:0,base:{instance:1,group:1,properties:{}},lookup:()=>null},onPropertyViewChanged:()=>{}},pool=new NativeGenerationPool({values:[2],free:[]}),transaction={id:0,entry:row.bound.entry,entryIndex:0,sourceRuleIndex:77,handler:0x34f64dcd,bins:make(row.bound.bins)},state={transactions:new Map([[0,transaction]]),transactionGenerations:[2],unitState584:Array(8).fill(26),suppressDeferredByte:0,deferred:[]};
  let bound=row.hasBound?transaction:null;const created=[],services={boundTransaction:()=>bound,setBoundTransaction:value=>{bound=value;},requestCompletion:id=>nativeQueueCoreTransactionCompletion(state,id),createTransaction:entry=>{const handle=pool.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16),value={...createTransactionInventory(definition,entry),id,entryIndex:0,sourceRuleIndex:-1};state.transactions.set(id,value);state.transactionGenerations[id]=stamp;created.push(id);return value;},sendTransaction:(id,rule)=>nativeSendRuleTransaction(state,id,0,rule),forwardTransaction:(id,rule)=>nativeQueueBoundRuleTransaction(state,id,7,0)};
  assert.equal(countResidentialConstructionRule(original,context,services).count,row.applied,row.rule);
  const before=structuredClone(original),result=runResidentialConstructionRule(original,context,services);assert.equal(result.ok,row.eligible,row.rule);assert.deepEqual(snapshot(context.local),row.expectedLocal,row.rule);assert.equal(Number(context.localFlags),row.expectedFlags,row.rule);assert.equal(bound?.id??-1,row.boundAfter,row.rule);assert.equal(context.unitPropertyView.selector,row.selector,row.rule);assert.deepEqual(created,row.created,row.rule);
  assert.deepEqual([...state.transactions.values()].map(tx=>({id:tx.id,sourceRuleIndex:tx.sourceRuleIndex,handler:tx.handler,bins:snapshot(tx.bins)})),row.transactions,row.rule);assert.deepEqual(state.deferred.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue,row.rule);assert.deepEqual(original,before);
 }
});
test('all18 homes preserve their own density construction bindings and original prototypes',()=>{
 assert.equal(Object.keys(definition.assets).length,18);assert.equal(Object.keys(definition.rules).length,21);assert.equal(Object.keys(definition.transports).length,3);
 for(const value of Object.values(definition.assets)){assert.equal(value.periodic.length,1);assert.equal(value.bindings.length,2);const start=definition.rules[value.periodic[0].rule],prototype=definition.transports[start.transportId.toString(16)];assert.equal(start.handlerId,0x34f64dcd);assert.equal(prototype.bins[0].amount,0);assert.equal(prototype.bins[0].capacity,1);assert.ok(value.bindings.some(row=>row.sink==='9654c8ab'));}
});
