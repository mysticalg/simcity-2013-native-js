import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{ResourceBins}from'../src/bin-rules.js';
import{createWorkerTransactionQueue,runWorkerDeparture,nativeWorkerDepartureFamily}from'../src/worker-departures.js';
import{countWorkerPedestrianDeparture,runWorkerPedestrianDeparture}from'../src/worker-pedestrian-departures.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-worker-departure.json'));
const definitions={format:1,transports:{'8e375d1c':fixture.prototype}};
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]));
const snapshot=bins=>[...bins.bins].map(([resource,bin])=>({resource,...bin}));
function setup(row){return{local:make(row.initialLocal),global:make(row.initialGlobal),completeFloatProperties:true,floatProperties:{},emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};}
const options=pool=>({definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true});
test('three pedestrian worker departures match36 original complete accounting/allocation/send executions',()=>{
 assert.equal(fixture.family,'pedestrian');assert.equal(fixture.cases.length,36);
 for(const row of fixture.cases){
  const context=setup(row),pool=createWorkerTransactionQueue(),rule=fixture.rules[row.rule],before=structuredClone(rule);
  const result=runWorkerPedestrianDeparture(rule,context,{...options(pool),canReach:()=>row.pathAllowed});
  assert.equal(result.ok,row.eligible);assert.equal(result.applied,row.applied);assert.deepEqual(snapshot(context.local),row.expectedLocal);assert.deepEqual(snapshot(context.global),row.expectedGlobal);
  assert.deepEqual(result.transactions.map(tx=>({sourceRuleIndex:tx.sourceRuleIndex,handler:tx.handler,bins:snapshot(tx.bins)})),row.transactions);
  assert.deepEqual(pool.queue.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue);
  assert.equal(result.nextRule,row.eligible?'c8d1eeea':'616feaa6');assert.equal(result.nextCount,1);assert.deepEqual(rule,before);
 }
});
test('pedestrian batch limit, payload and worker/global conservation remain genuine',()=>{
 const row=fixture.cases.find(row=>row.rule==='978b279f'&&row.initialLocal[0].amount===25&&row.pathAllowed),context=setup(row),pool=createWorkerTransactionQueue();
 context.floatProperties={'0e33502e':12};
 const result=runWorkerPedestrianDeparture(fixture.rules[row.rule],context,{...options(pool),creation:{entryIndex:0,tick:50,position:[10,20,30]}});
 assert.equal(result.applied,3);assert.equal(result.transactions.length,3);assert.equal(context.local.get(0xc34ce87f).amount,22);assert.equal(context.global.get(0xb1731656).amount,22);
 for(const tx of result.transactions){assert.equal(tx.handler,0xe7565405);assert.equal(tx.entry,0x8e375d1c);assert.equal(tx.bins.get(0xc86636f4).amount,1);assert.deepEqual(tx.position,[10,20,30]);assert.equal(tx.createdTick,50);}
 assert.equal(result.transactions.reduce((sum,tx)=>sum+tx.bins.get(0xc86636f4).amount,0)+context.local.get(0xc34ce87f).amount,25);
 assert.equal(new Set(result.transactions.map(tx=>tx.bins)).size,3);
});
test('missing reachability, invalid family or storage budget cannot consume pedestrian workers',()=>{
 const row=fixture.cases.find(row=>row.eligible&&row.applied>1),rule=fixture.rules[row.rule];
 for(const change of[opts=>delete opts.canReach,opts=>opts.maximumTransactions=1]){
  const context=setup(row),pool=createWorkerTransactionQueue(),opts=options(pool),before=snapshot(context.local);change(opts);assert.throws(()=>runWorkerPedestrianDeparture(rule,context,opts));assert.deepEqual(snapshot(context.local),before);assert.equal(pool.transactions.size,0);assert.equal(pool.queue.length,0);
 }
 const context=setup(row),pool=createWorkerTransactionQueue();assert.equal(countWorkerPedestrianDeparture(rule,context,{definitions,canReach:()=>false}).count,0);
 assert.throws(()=>runWorkerDeparture(rule,context,options(pool)),/Unsupported original worker/);
 assert.throws(()=>nativeWorkerDepartureFamily('decorative'),/Unsupported original worker/);
 assert.equal(pool.transactions.size,0);
});
