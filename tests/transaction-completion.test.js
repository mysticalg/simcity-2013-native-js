import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {nativeCompleteCoreTransaction} from '../src/core-transaction-completion.js';
import {nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transaction-completion.json',import.meta.url)));

test('core completion, real payload reset, lifetime release and journal match 144 whole native executions',()=>{
 assert.equal(fixture.cases.length,144);
 for(const {input:row,expected}of fixture.cases){
  const calls=[],writes=[],transaction={id:7,entryIndex:4,handler:0x54abdf8c,handlerIndex:row.handlerIndex,bins:new ResourceBins([[123,0,1]])},pool=new NativeGenerationPool({values:[0,0,0,0,0,0,0,row.generation],free:[]});
  const state={busy:row.busy,transactions:new Map([[7,transaction]]),transactionPool:pool,transactionGenerations:[0,0,0,0,0,0,0,row.generation],completionHandlers:[],completionObservers:[],word17a0:row.word17a0,word1904:row.word1904,stream:{write:bytes=>{const accepted=writes.length!==row.failWriteAt;writes.push({bytes:Buffer.from(bytes).toString('hex'),accepted});return accepted;}}};
  const observers=Array.from({length:4},(_,index)=>(tx,id)=>{assert.equal(tx,transaction);calls.push(['observer',index,id,state.busy]);if(index===0&&row.mutateObserver)state.completionObservers=observers;});
  state.completionObservers=observers.slice(0,row.observers);
  state.completionHandlers=Array.from({length:row.handlers},(_,index)=>id=>{calls.push(['handler',index,id,state.busy]);if(row.mutateHandler)state.completionObservers=observers.slice(0,3);});
  nativeCompleteCoreTransaction(state,7,{transactionDefaults:{position:row.position,binIndexSize:1}});
  const {id,bins,...payload}=transaction;assert.equal(id,7);
  assert.deepEqual({calls,writes,busy:state.busy,generation:state.transactionGenerations[7],free:pool.snapshot().free,word1904:state.word1904,payload:{...payload,binCount:bins.bins.size}},expected);
  assert.equal(state.transactions.has(7),false);assert.equal(pool.handleAt(7),null);assert.throws(()=>nativeCompleteCoreTransaction(state,7,{transactionDefaults:{position:row.position,binIndexSize:1}}),/completion identity/);
 }
});

test('a completed slot is reusable and old deferred records cannot complete the new transaction',()=>{
 const pool=new NativeGenerationPool();for(let i=0;i<8;i++)pool.allocate();
 const first={id:7,handlerIndex:-1,bins:new ResourceBins([[123,0,1]])},state={busy:0,transactions:new Map([[7,first]]),transactionPool:pool,transactionGenerations:Array(8).fill(0),completionHandlers:[],completionObservers:[],word17a0:0,word1904:0,stream:{write:()=>true}};
 const old={kind:1,transaction:7,stamp:0,ruleIndex:-1,targetUnit:-1,targetStamp:0},queue=[{...old},{...old}];let completions=0;
 const result=nativeDispatchTransactionQueue(queue,{transactionStamp:id=>state.transactionGenerations[id],unitStamp:()=>0,dispatch:[()=>assert.fail(),id=>{nativeCompleteCoreTransaction(state,id,{transactionDefaults:{position:[0,0,0],binIndexSize:1}});completions++;const handle=pool.allocate();assert.equal(handle,'0000000200000007');state.transactionGenerations[id]=2;state.transactions.set(id,{id,handlerIndex:-1,bins:new ResourceBins([[123,1,1]])});},()=>assert.fail(),()=>assert.fail()]});
 assert.equal(completions,1);assert.deepEqual(result.trace.map(row=>row.dispatched),[true,false]);assert.equal(result.trace[1].reason,'transaction-stamp');assert.equal(state.transactions.get(7).bins.get(123).amount,1);assert.equal(first.bins.bins.size,0);assert.equal(queue.length,0);
});
