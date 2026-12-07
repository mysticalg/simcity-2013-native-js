import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transaction-dispatch.json',import.meta.url)));
const decode=([kind,transaction,stamp,ruleIndex,targetUnit,targetStamp])=>({kind,transaction,stamp,ruleIndex,targetUnit,targetStamp});

test('all original dispatch paths, lifetime filters, reentrant append and final clearing match full 005e6450 executions',()=>{
 assert.equal(fixture.routine,'005e6450');assert.equal(fixture.cases.length,4);
 for(const row of fixture.cases){
  const queue=fixture.rows.map(decode),stamps=Array.from({length:8},(_,i)=>10+i),calls=[];
  const dispatch=Array.from({length:4},(_,kind)=>(...args)=>{
   calls.push({kind,args});
   if(kind===0&&args[0]===0){if(row.append)queue.push(decode([2,7,17,-1,-1,0]));if(row.invalidate)stamps[1]=12;}
  });
  const result=nativeDispatchTransactionQueue(queue,{transactionStamp:id=>stamps[id],unitStamp:id=>[20,21][id],dispatch});
  assert.deepEqual(calls,row.calls);assert.equal(queue.length,row.remaining);
  assert.equal(result.trace.filter(r=>r.dispatched).length,row.calls.length);
  assert.ok(result.trace.some(r=>r.reason==='transaction-stamp'));assert.ok(result.trace.some(r=>r.reason==='unknown-kind'));
 }
});

test('incomplete dispatch inputs cannot clear or execute a queued worker',()=>{
 for(const edit of[providers=>providers.dispatch=[],providers=>providers.transactionStamp=undefined]){
  let calls=0;const queue=[decode(fixture.rows[0])],before=structuredClone(queue),providers={transactionStamp:()=>10,unitStamp:()=>0,dispatch:Array.from({length:4},()=>()=>calls++)};edit(providers);
  assert.throws(()=>nativeDispatchTransactionQueue(queue,providers));assert.deepEqual(queue,before);assert.equal(calls,0);
 }
 const queue=[decode(fixture.rows[0])];assert.throws(()=>nativeDispatchTransactionQueue(queue,{transactionStamp:()=>undefined,unitStamp:()=>0,dispatch:Array.from({length:4},()=>()=>{})}),/lifetime stamp/);assert.equal(queue.length,1);
});

test('a malformed appended record or runaway append cannot silently drop queued work',()=>{
 for(const malformed of[false,true]){
  const queue=[decode(fixture.rows[0])];let calls=0;
  const dispatch=Array.from({length:4},()=>()=>{calls++;queue.push(malformed?{}:decode(fixture.rows[0]));});
  assert.throws(()=>nativeDispatchTransactionQueue(queue,{transactionStamp:()=>10,unitStamp:()=>0,dispatch},{maxRecords:3}),malformed?/six-word/:/execution bound/);
  assert.equal(calls,malformed?1:3);assert.equal(queue.length,malformed?2:4);
 }
});
