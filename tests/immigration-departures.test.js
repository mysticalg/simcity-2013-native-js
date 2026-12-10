import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {createTransactionInventory} from '../src/transactions.js';
import {nativeInitializeTransactionReference} from '../src/transaction-source-reference.js';
import {nativeQueueCoreTransactionCompletion} from '../src/deferred-transaction-dispatch.js';
import {nativeSendRuleTransaction} from '../src/residential-construction-actions.js';
import {countImmigrationDeparture,runImmigrationDeparture} from '../src/immigration-departures.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),data=json('../assets/rules/regional-population.json'),fixture=json('./fixtures/native-immigration-departure.json');
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]),{allowOverCapacity:true}),snapshot=bins=>[...bins.bins].map(([resource,bin])=>({resource,...bin}));
function setup(row){
 const rule=data.rules[row.rule],context={local:make(row.initialLocal),global:make(row.initialGlobal)},generations=new NativeGenerationPool({values:row.hasBound?[2]:[],free:[]}),transactions=new Map(),core={transactions,transactionGenerations:generations.snapshot().values,deferred:[],suppressDeferredByte:0},created=[];
 let bound=row.hasBound?{...createTransactionInventory(data,rule.transportId),id:0,stamp:2,entryIndex:0,sourceRuleIndex:77}:null;
 if(bound)transactions.set(0,bound);
 const services={definitions:data,canReach:()=>row.pathAllowed,boundTransaction:()=>bound,setBoundTransaction:value=>{bound=value;},requestCompletion:id=>nativeQueueCoreTransactionCompletion(core,id),
  createTransaction:(resource,rule)=>{const handle=generations.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16),tx=nativeInitializeTransactionReference({...createTransactionInventory(data,resource),id,stamp,entryIndex:0,sourceRuleIndex:-1},{slot:7,stamp:19});transactions.set(id,tx);core.transactionGenerations[id]=stamp;created.push(tx);return tx;},
  sendTransaction:(id,rule)=>nativeSendRuleTransaction(core,id,0,rule)};
 return{rule,context,services,core,created,generations,bound:()=>bound};
}

test('all18 genuine immigration actions match648 full unchanged native eligibility/application/queue runs',()=>{
 assert.equal(fixture.cases.length,648);assert.equal(new Set(fixture.cases.map(row=>row.rule)).size,18);
 for(const row of fixture.cases){
  const state=setup(row),before=structuredClone(state.rule),result=runImmigrationDeparture(state.rule,state.context,state.services);
  assert.equal(result.ok,row.eligible,row.rule);assert.equal(result.applied,row.applied,row.rule);assert.deepEqual(snapshot(state.context.local),row.expectedLocal);assert.deepEqual(snapshot(state.context.global),row.expectedGlobal);
  assert.equal(state.bound()?.id??-1,row.boundAfter);assert.deepEqual(state.created.map(tx=>tx.id),row.created);
  assert.deepEqual(state.created.map(tx=>({id:tx.id,sourceRuleIndex:tx.sourceRuleIndex,handler:tx.handler,bins:snapshot(tx.bins)})),row.transactions);
  assert.deepEqual(state.core.deferred.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue);
  assert.deepEqual(state.rule,before);assert.equal(result.nextRule,row.eligible?state.rule.onSuccessRule:state.rule.onFailRule);
 }
});

test('one true departure moves one global immigration token into the actual declared moving-in payload',()=>{
 const row=fixture.cases.find(row=>row.rule==='2d34dc02'&&row.initialGlobal[0].amount===30&&row.initialLocal[0].amount===0&&row.pathAllowed&&!row.hasBound),state=setup(row),result=runImmigrationDeparture(state.rule,state.context,state.services);
 assert.equal(result.applied,1);assert.equal(state.context.global.get(0x9c124fc1).amount,29);assert.equal(state.context.local.get(0xa7f15ae3).amount,0);
 assert.equal(result.transactions[0].entry,0x31ed442d);assert.equal(result.transactions[0].bins.get(0xa9ecede4).amount,1);assert.equal(result.transactions[0].bins.get(0x31ed442d).amount,0);
 assert.deepEqual(result.transactions[0].reference10,[7,19]);assert.equal(state.bound(),null);assert.deepEqual(state.core.deferred.map(row=>row.kind),[0]);
});

test('unavailable destination or inventory preserves immigration tokens and old binding without allocating',()=>{
 for(const row of fixture.cases.filter(row=>!row.eligible)){
  const state=setup(row),old=state.bound(),result=runImmigrationDeparture(state.rule,state.context,state.services);
  assert.equal(result.applied,0);assert.equal(state.created.length,0);assert.deepEqual(state.core.deferred,[]);assert.equal(state.bound(),old);
 }
});

test('missing real reachability or transaction owners cannot silently replace the native immigration action',()=>{
 const row=fixture.cases.find(row=>row.eligible),state=setup(row),before=snapshot(state.context.global);
 assert.throws(()=>countImmigrationDeparture(state.rule,state.context,{definitions:data}),/reachability/);
 assert.throws(()=>runImmigrationDeparture(state.rule,state.context,{...state.services,sendTransaction:undefined}),/owners/);
 assert.deepEqual(snapshot(state.context.global),before);assert.equal(state.created.length,0);
 const changed=structuredClone(state.rule);changed.raw[1]|=0x10000;assert.throws(()=>runImmigrationDeparture(changed,state.context,state.services),/program/);
});
