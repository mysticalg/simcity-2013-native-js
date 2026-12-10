import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {createTransactionInventory} from '../src/transactions.js';
import {nativeQueueCoreTransactionCompletion} from '../src/deferred-transaction-dispatch.js';
import {countResidentialConstructionRule,runResidentialConstructionRule,nativeSendRuleTransaction} from '../src/residential-construction-actions.js';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url))),fixture=read('./fixtures/native-residential-removal-signal.json'),rule=read('../assets/rules/residential-retirement.json').rules['846eb953'];
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]),{allowOverCapacity:true}),snapshot=bins=>[...bins.bins].map(([resource,row])=>({resource,...row}));
test('96 whole original removal Signal actions preserve declared non-Vehicle prototype, dynamic bins, controls, completion and startup order',()=>{
 assert.equal(fixture.cases.length,96);
 for(const row of fixture.cases){
  const definition={format:1,transports:{'2eda920c':row.prototype}},records=[],context={local:make(row.initialLocal),localFlags:BigInt(row.initialFlags[0])|(BigInt(row.initialFlags[1])<<32n),emitEvent:(event,meta)=>records.push({event,meta}),dispatchLifecycleEvent:(event,meta)=>records.push({event,meta})},pool=new NativeGenerationPool({values:[2],free:[]}),transaction={id:0,entry:rule.transportId,entryIndex:0,sourceRuleIndex:77,handler:0x34f64dcd,bins:make(row.prototype.bins)},state={transactions:new Map([[0,transaction]]),transactionGenerations:[2],suppressDeferredByte:0,deferred:[]},created=[];
  let bound=row.hasBound?transaction:null;
  const services={boundTransaction:()=>bound,setBoundTransaction:value=>{bound=value;},requestCompletion:id=>nativeQueueCoreTransactionCompletion(state,id),createTransaction:entry=>{const handle=pool.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16),value={...createTransactionInventory(definition,entry),id,entryIndex:0,sourceRuleIndex:-1};state.transactions.set(id,value);state.transactionGenerations[id]=stamp;created.push(id);return value;},sendTransaction:(id,rule)=>nativeSendRuleTransaction(state,id,0,rule)};
  assert.equal(countResidentialConstructionRule(rule,context,services).count,row.applied);const result=runResidentialConstructionRule(rule,context,services);assert.equal(result.ok,row.eligible);assert.deepEqual(snapshot(context.local),row.expectedLocal);assert.deepEqual([Number(context.localFlags&0xffffffffn),Number(context.localFlags>>32n)],row.expectedFlags);assert.equal(bound?.id??-1,row.boundAfter);assert.deepEqual(created,row.created);assert.deepEqual([...state.transactions.values()].map(tx=>({id:tx.id,sourceRuleIndex:tx.sourceRuleIndex,handler:tx.handler,bins:snapshot(tx.bins)})),row.transactions);assert.deepEqual(state.deferred.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue);assert.deepEqual(records.map(row=>row.event),rule.successEvents);assert.ok(records.every(record=>record.meta.rule===rule.id&&record.meta.success&&record.meta.applied===row.applied));
 }
});
