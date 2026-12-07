import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {nativeForwardCoreTransaction,nativeInvalidateTransactionIdentity,nativeRebindTransactionInventory} from '../src/core-transaction-forward.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-transaction-forward.json',import.meta.url)));
const inventory=rows=>new ResourceBins(rows),lookup=rows=>[0,1].map(id=>{const index=rows.findIndex(row=>row[0]===id);return index<0?65535:index;});
test('core forward, carried inventory, generation invalidation and observer/handler order match72whole original executions',()=>{
 assert.equal(fixture.routine,'005e5d20');assert.equal(fixture.cases.length,72);
 for(const{input:r,expected}of fixture.cases){
  const calls=[],writes=[],transaction={id:7,stamp:r.generation,entryIndex:4,handler:0x111,sourceUnit:2,sourceStamp:17,reference10:[2,17],sourceRuleIndex:9,position:[1.25,2.5,3.75],createdTick:99,handlerIndex:0,bins:inventory(r.previous),binIndex:lookup(r.previous),binLimits:[1,2],binChanges:0};
  const bins=transaction.bins,state={transactions:new Map([[7,transaction]]),transactionPool:new NativeGenerationPool({values:[0,0,0,0,0,0,0,r.generation],free:[]}),transactionGenerations:[0,0,0,0,0,0,0,r.generation],busy:r.busy,allowUnknownHandlerByte:Number(r.allowed),word17a0:r.tick,word1904:r.lastTick,stream:{write(bytes){writes.push(Buffer.from(bytes).toString('hex'));return true;}},completionHandlers:[],handlers:[],forwardObservers:[]};
  state.completionHandlers=Array.from({length:r.handlers},(_,index)=>id=>calls.push(['old',index,id,state.busy]));
  state.handlers=Array.from({length:r.handlers},(_,index)=>(id,tx)=>{assert.equal(tx,transaction);calls.push(['start',index,id,state.busy]);});
  state.forwardObservers=Array.from({length:r.observers},(_,index)=>(tx,id)=>{assert.equal(tx,transaction);calls.push(['observer',index,id,state.busy]);if(index===0&&r.mutate){state.forwardObservers.push(()=>{throw Error('New observer must wait');});transaction.handlerIndex=0;}});
  const rule={id:'1234abcd',transports:r.transports?[{}]:[],transportId:r.selection==='none'?0:0xabc,handlerId:r.handlerMode==='explicit'?0x222:0},prototype={bins:inventory(r.prototype),binIndex:lookup(r.prototype),binLimits:[1,2],binChanges:0};
  const result=nativeForwardCoreTransaction(state,7,r.target,31,{
   ruleForIndex:index=>{assert.equal(index,31);return rule;},selectEntry:(key,seed)=>{calls.push(['select',key,seed]);return r.selected;},handlerForIdentity:key=>{calls.push(['defaultHandler',key]);return r.handlerMode==='default'?0x222:0;},resolveHandler:key=>{calls.push(['resolve',key]);return r.resolved;},unitReference:slot=>({slot,stamp:slot<0?0xffffffff:19}),unitPosition:slot=>{assert.equal(slot,3);return[4.5,-5.25,6.75];},entryPrototype:index=>{assert.equal(index,r.selected);return prototype;},completeTransaction:id=>calls.push(['complete',id]),ruleJournalWord:key=>{assert.equal(key,0x1234abcd);return 0xdeadbeef;},
  });
  assert.equal(transaction.bins,bins);const payload={...transaction,bins:[...bins.bins].map(([id,bin])=>[id,bin.amount,bin.capacity])};delete payload.id;delete payload.stamp;
  assert.deepEqual({payload,calls,writes,generation:state.transactionGenerations[7],busy:state.busy,lastTick:state.word1904},expected,JSON.stringify(r));
  assert.equal(transaction.stamp,expected.generation);assert.equal(state.transactionPool.handleAt(7),expected.generation.toString(16).padStart(8,'0')+'00000007');assert.deepEqual(state.transactionPool.snapshot().free,[]);assert.equal(result.completed,calls.some(row=>row[0]==='complete'));
 }
});
test('occupied generation changes invalidate old handles without changing allocation order, and reject exhaustion',()=>{
 const pool=new NativeGenerationPool({values:[18,3,0xfffffffe],free:[1]}),tx={stamp:18},state={transactionPool:pool,transactions:new Map([[0,tx]]),transactionGenerations:[18,3,0xfffffffe]},old=pool.handleAt(0);
 assert.equal(nativeInvalidateTransactionIdentity(state,0),20);assert.equal(pool.isLive(old),false);assert.equal(pool.isLive(pool.handleAt(0)),true);assert.deepEqual(pool.snapshot().free,[1]);
 assert.throws(()=>pool.invalidate(pool.handleAt(2)),/exhausted/);assert.throws(()=>pool.invalidate(old),/stale/);
});
test('prototype rebind retains positive carried resources by identity, clamps to new capacities and preserves the owned container',()=>{
 const transaction={bins:inventory([[10,7,20],[20,0,20],[30,2,2]])},owned=transaction.bins,prototype={bins:inventory([[20,4,8],[10,1,3],[40,6,10]]),binIndex:[65535,0,1,2],binLimits:[1,2],binChanges:9};
 nativeRebindTransactionInventory(transaction,prototype);assert.equal(transaction.bins,owned);assert.deepEqual([...owned.bins],[[20,{amount:4,capacity:8}],[10,{amount:3,capacity:3}],[40,{amount:6,capacity:10}]]);assert.equal(transaction.binChanges,9);assert.notEqual(transaction.binIndex,prototype.binIndex);
});
