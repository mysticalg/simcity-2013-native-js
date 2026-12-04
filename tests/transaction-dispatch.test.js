import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {runCreateAgentRule}from '../src/transactions.js';
import {sendPreparedTransaction}from '../src/transaction-dispatch.js';
import {runUnitRule}from '../src/unit-rules.js';
const source=JSON.parse(readFileSync('assets/rules/service-departures-source.json'));
const create=source.rules[source.createRule],send=source.rules[source.sendRule],entry=0x92bee95f,handler=0x54abdf8c;
const prepare=()=>{const result=runCreateAgentRule(create,{},source);assert.equal(result.ok,true);assert.equal(result.nextRule,send.id);return result.transaction};
const pool=()=>new Map([[send.transports[0].sink,{totalSinkCapacity:1}]]);

test('original fire-truck creation loads one token into its six declared bins and hands off the same transaction',()=>{
 const before=structuredClone(source),transaction=prepare();assert.equal(transaction.entry,entry);assert.equal(transaction.handler,handler);
 assert.equal(source.agentTestCensus.rows,2747);assert.equal(source.agentTestCensus.zeroToFLTMax,0);
 assert.deepEqual(transaction.bins.get(entry),{amount:1,capacity:1});assert.equal(transaction.bins.bins.size,6);
 for(const row of source.transports['92bee95f'].bins)if(row.resource!==entry)assert.deepEqual(transaction.bins.get(row.resource),{amount:row.amount,capacity:row.capacity});
 const packets=[],pools=pool(),result=sendPreparedTransaction(send,transaction,{sourceUnit:17,pathPools:pools,handlers:new Map([[handler,packet=>{packets.push(packet);return true}]])});
 assert.equal(result.accepted,true);assert.equal(result.transaction,null);assert.equal(packets.length,1);assert.equal(packets[0].transaction,transaction);
 assert.equal(packets[0].sourceUnit,17);assert.equal(packets[0].handler,handler);assert.equal(packets[0].groups.length,1);
 assert.deepEqual(packets[0].groups[0].candidates.map(c=>c.sink),send.transports.map(c=>c.sink));assert.equal(pools.get(send.transports[0].sink).totalSinkCapacity,1);
 assert.ok(Object.isFrozen(packets[0]));assert.ok(Object.isFrozen(packets[0].groups[0].candidates));assert.deepEqual(source,before);
});
test('a full or absent destination pool cannot call the handler or consume a prepared transaction',()=>{
 const transaction=prepare();let calls=0;const handlers=new Map([[handler,()=>{calls++;return true}]]);
 for(const pathPools of [new Map(),new Map([[send.transports[0].sink,{totalSinkCapacity:0}]])]){
  const result=sendPreparedTransaction(send,transaction,{sourceUnit:1,pathPools,handlers});assert.equal(result.accepted,false);assert.equal(result.transaction,transaction);assert.equal(transaction.bins.get(entry).amount,1);
 }assert.equal(calls,0);
 assert.equal(sendPreparedTransaction(send,transaction,{sourceUnit:1,pathPools:pool(),handlers}).accepted,true);assert.equal(calls,1);
});
test('handler rejection retains ownership, accepted ownership cannot be sent twice, and reentry is blocked',()=>{
 const transaction=prepare(),options={sourceUnit:1,pathPools:pool(),handlers:new Map([[handler,()=>false]])};
 assert.equal(sendPreparedTransaction(send,transaction,options).reason,'handler-rejected');
 options.handlers.set(handler,()=>{assert.throws(()=>sendPreparedTransaction(send,transaction,options),/ownership/);return true});
 assert.equal(sendPreparedTransaction(send,transaction,options).accepted,true);
 assert.throws(()=>sendPreparedTransaction(send,transaction,options),/ownership/);
 assert.equal(sendPreparedTransaction(send,prepare(),options).accepted,true,'a different declared transaction remains independent');
});
test('a missing consumer, unfulfilled handler conversion, unsupported rule action or missing pool cannot be hidden',()=>{
 const transaction=prepare(),options={sourceUnit:1,pathPools:pool(),handlers:new Map([[handler,()=>true]])};
 assert.throws(()=>sendPreparedTransaction(send,transaction,{...options,handlers:new Map()}),/registered/);
 assert.throws(()=>sendPreparedTransaction(send,transaction,{...options,pathPools:undefined}),/path pools/);
 assert.throws(()=>sendPreparedTransaction(send,transaction,{...options,sourceUnit:undefined}),/source/);
 const conversion=structuredClone(send);conversion.handlerId=conversion.raw[35]=0xe7565405;
 assert.throws(()=>sendPreparedTransaction(conversion,transaction,options),/conversion/);
 for(const slot of [1,4,6,8,10,12,14,17,19,21,23,25,26,27,28,29,30,32,34]){
  const bad=structuredClone(send);bad.raw[slot]=bad.raw[slot]===0?1:0;assert.throws(()=>sendPreparedTransaction(bad,transaction,options),/pure/);
 }
 assert.throws(()=>runUnitRule(send,{agent:transaction.bins}),/Unsupported native/);
 assert.equal(transaction.bins.get(entry).amount,1);
});
test('consumer exceptions and implicit async acceptance never report a successful handoff',()=>{
 const transaction=prepare(),options={sourceUnit:1,pathPools:pool(),handlers:new Map([[handler,()=>{throw Error('queue unavailable')} ]])};
 assert.throws(()=>sendPreparedTransaction(send,transaction,options),/queue unavailable/);
 options.handlers.set(handler,()=>Promise.resolve(true));assert.throws(()=>sendPreparedTransaction(send,transaction,options),/explicitly/);
 options.handlers.set(handler,()=>true);assert.equal(sendPreparedTransaction(send,transaction,options).accepted,true);
});
