import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{ResourceBins}from'../src/bin-rules.js';
import{runWorkerDeparture,createWorkerTransactionQueue,countWorkerDeparture}from'../src/worker-departures.js';
import{NativeGenerationPool}from'../src/zoning-pools.js';
import{nativeDispatchTransactionQueue}from'../src/deferred-transaction-dispatch.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-worker-departure.json'));
const definitions={format:1,transports:{'66b91bdf':fixture.prototype}};
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]));
const snapshot=bins=>[...bins.bins].map(([resource,bin])=>({resource,...bin}));
function setup(row){return{local:make(row.initialLocal),global:make(row.initialGlobal),completeFloatProperties:true,floatProperties:{},emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:1},selectedUnitRef:null}};}
test('three intact native worker records match 36 original eligibility/application/send executions without erasing their action flags',()=>{
 assert.equal(fixture.eligibilityRoutine,'006201e0');assert.equal(fixture.routine,'0061e6f0');assert.equal(fixture.cases.length,36);
 for(const row of fixture.cases){
  const context=setup(row),pool=createWorkerTransactionQueue(),rule=fixture.rules[row.rule],before=structuredClone(rule);
  const result=runWorkerDeparture(rule,context,{definitions,pool,sourceUnit:row.sourceUnit,sourceStamp:row.sourceStamp,sourceRuleIndex:row.sourceRuleIndex,canReach:()=>row.pathAllowed});
  assert.equal(result.ok,row.eligible);assert.equal(result.applied,row.applied);assert.deepEqual(snapshot(context.local),row.expectedLocal);assert.deepEqual(snapshot(context.global),row.expectedGlobal);
  assert.deepEqual(result.transactions.map(tx=>({sourceRuleIndex:tx.sourceRuleIndex,handler:tx.handler,bins:snapshot(tx.bins)})),row.transactions);
  assert.deepEqual(pool.queue.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue);
  assert.equal(pool.transactions.size,row.transactions.length);assert.equal(result.nextRule,row.eligible?rule.onSuccessRule:rule.onFailRule);assert.deepEqual(rule,before);
 }
});

test('native generation reuse cannot dispatch a stale queued worker to the replacement transaction',()=>{
 const row=fixture.cases.find(row=>row.eligible&&row.applied===1),context=setup(row),pool=createWorkerTransactionQueue();
 // Explicit already-released slot fixture. Its previous trip/cleanup is not
 // simulated; generation reuse itself is the original shared allocator.
 pool.generations=new NativeGenerationPool({values:[1],free:[0]});
 pool.queue.push({kind:0,transaction:0,stamp:0,ruleIndex:-1,targetUnit:-1,targetStamp:0});
 const creation={entryIndex:0,tick:50,position:[11,22,33]};
 const result=runWorkerDeparture(fixture.rules[row.rule],context,{definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true,creation});
 assert.equal(result.transactions[0].id,0);assert.equal(result.transactions[0].stamp,2);assert.deepEqual(result.transactions[0].position,creation.position);assert.notEqual(result.transactions[0].position,creation.position);assert.equal(result.transactions[0].createdTick,50);
 const started=[];
 const dispatch=nativeDispatchTransactionQueue(pool.queue,{transactionStamp:id=>pool.transactions.get(id)?.stamp,unitStamp:()=>0,dispatch:[id=>started.push(id),()=>{},()=>{},()=>{}]});
 assert.deepEqual(started,[0]);assert.equal(dispatch.trace[0].reason,'transaction-stamp');
});

test('invalid source pose metadata cannot consume resident workers or allocate a transaction',()=>{
 const row=fixture.cases.find(row=>row.eligible&&row.applied===1),context=setup(row),pool=createWorkerTransactionQueue(),before=snapshot(context.local);
 assert.throws(()=>runWorkerDeparture(fixture.rules[row.rule],context,{definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true,creation:{entryIndex:0,tick:50,position:[NaN,0,0]}}),/source-unit position/);
 assert.deepEqual(snapshot(context.local),before);assert.deepEqual(pool.generations.snapshot(),{values:[],free:[]});
});
test('original property batch limit feeds combined accounting while each created car carries exactly one native worker',()=>{
 const row=fixture.cases.find(row=>row.rule==='751b1a2c'&&row.initialLocal[0].amount===25&&row.pathAllowed),context=setup(row),pool=createWorkerTransactionQueue();context.floatProperties={'0e33502e':40};
 let received=0;context.uiEventState.selectedUnitRef={slot:7,stamp:1};context.emitEvent=()=>received++;
 const result=runWorkerDeparture(fixture.rules[row.rule],context,{definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true});
 assert.equal(result.applied,10);assert.equal(context.local.get(0xc34ce87f).amount,15);assert.equal(result.transactions.length,10);assert.equal(received,1);
 for(const tx of result.transactions)assert.equal(tx.bins.get(0xc86636f4).amount,1);
 const bins=result.transactions.map(tx=>tx.bins);assert.equal(new Set(bins).size,10);
 assert.equal(result.transactions.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0)+context.local.get(0xc34ce87f).amount,25);
});
test('absent reachability, invalid UI state and exceeded allocation budget cannot consume workers or enqueue transactions',()=>{
 const row=fixture.cases.find(row=>row.eligible&&row.applied===10),rule=fixture.rules[row.rule];
 for(const kind of['reachability','ui','budget','alias']){
  const context=setup(row),pool=createWorkerTransactionQueue(),options={definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true};
  if(kind==='reachability')options.canReach=undefined;if(kind==='ui')delete context.uiEventState;if(kind==='budget')options.maximumTransactions=1;if(kind==='alias')context.global=context.local;
  const before=snapshot(context.local);assert.throws(()=>runWorkerDeparture(rule,context,options));assert.deepEqual(snapshot(context.local),before);assert.equal(pool.transactions.size,0);assert.equal(pool.queue.length,0);assert.deepEqual(pool.generations.snapshot(),{values:[],free:[]});
 }
 const context=setup(row),before=snapshot(context.local);assert.equal(countWorkerDeparture(rule,context,{definitions,canReach:()=>false}).count,0);assert.deepEqual(snapshot(context.local),before);
});
