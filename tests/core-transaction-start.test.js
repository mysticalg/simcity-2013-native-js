import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeStartCoreTransaction} from '../src/core-transaction-start.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-transaction-start.json',import.meta.url)));

test('core startup observer/handler dispatch and busy restoration match 54 complete original executions',()=>{
 assert.equal(fixture.routine,'005d4dd0');assert.equal(fixture.cases.length,54);
 for(const row of fixture.cases){
  const calls=[],transaction={id:7,handler:0x54abdf8c},state={busy:row.busy,observers:[],handlers:[]};
  const handlers=Array.from({length:2},(_,index)=>(id,tx)=>{assert.equal(tx,transaction);calls.push({kind:'handler',index,id,busy:state.busy});});
  state.handlers=handlers.slice(0,row.handlers);
  state.observers=Array.from({length:row.observers},(_,index)=>(tx,id)=>{
   assert.equal(tx,transaction);calls.push({kind:'observer',index,id,busy:state.busy});
   if(index===0&&row.mutate){state.observers.push(()=>{throw Error('Appended observer must wait for another startup');});transaction.handlerIndex=1;state.handlers=handlers;}
  });
  const result=nativeStartCoreTransaction(state,7,transaction,{resolveHandler:key=>{assert.equal(key,0x54abdf8c);return row.handlerIndex;}});
  assert.deepEqual({calls,handlerIndex:transaction.handlerIndex,busy:state.busy},row.expected);assert.equal(result.started,calls.some(c=>c.kind==='handler'));
 }
});

test('unknown handler registry and invalid transaction identity cannot mark a core busy or notify observers',()=>{
 let calls=0;const state={busy:5,observers:[()=>calls++],handlers:[()=>calls++]},transaction={id:7,handler:1};
 assert.throws(()=>nativeStartCoreTransaction(state,8,transaction,{resolveHandler:()=>0}),/startup state/);
 assert.throws(()=>nativeStartCoreTransaction(state,7,transaction,{resolveHandler:()=>undefined}),/registry index/);
 assert.equal(state.busy,5);assert.equal(calls,0);assert.equal(Object.hasOwn(transaction,'handlerIndex'),false);
});

test('browser callback errors retain completed effects and restore the original busy byte',()=>{
 const transaction={id:7,handler:1},state={busy:5,observers:[tx=>{tx.observed=true;throw Error('consumer stopped');}],handlers:[]};
 assert.throws(()=>nativeStartCoreTransaction(state,7,transaction,{resolveHandler:()=>0}),/consumer stopped/);
 assert.equal(state.busy,5);assert.equal(transaction.observed,true);assert.equal(transaction.handlerIndex,0);
});
