import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeCarAgentTest,nativeWorkerCanReach}from'../src/car-agent-tests.js';
import{runWorkerDeparture,createWorkerTransactionQueue}from'../src/worker-departures.js';
import{ResourceBins}from'../src/bin-rules.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-car-agent-test.json'));
test('car departure eligibility matches all 256 complete original capacity/range tests and exact attachment-query counts',()=>{
 assert.equal(fixture.routine,'0071fb00');assert.equal(fixture.cases.length,256);
 for(const row of fixture.cases){
  let queried=0;const context={totalCount:row.totalCount,costRecords:row.costs.map(value=>[{}, {value}])};
  const actual=nativeCarAgentTest({typeId:0x1bb6f93b,range:row.range},{slot:7,stamp:19},{contextForSink:id=>{assert.equal(id,0x1bb6f93b);return row.contextExists?context:null;},attachSource:(ctx,unit)=>{assert.equal(ctx,context);assert.equal(unit.slot,7);queried++;return row.attached?1:null;}});
  assert.equal(actual,row.allowed,JSON.stringify(row));assert.equal(queried,row.attachmentQueries);
 }
});
test('genuine worker departure combines native route-cost eligibility with native accounting and transaction payloads',()=>{
 const source=JSON.parse(readFileSync('tests/fixtures/native-worker-departure.json')),rule=source.rules['751b1a2c'],row=source.cases.find(row=>row.rule===rule.id&&row.applied===10);
 const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]));
 const local=make(row.initialLocal),global=make(row.initialGlobal),context={local,global,floatProperties:{},completeFloatProperties:true,emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 const route={totalCount:7,costRecords:[[{value:399}],[{value:400}]]},providers={contextForSink:()=>route,attachSource:()=>0};
 const options={definitions:{format:1,transports:{'66b91bdf':source.prototype}},pool:createWorkerTransactionQueue(),sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:r=>nativeWorkerCanReach(r,{slot:7,stamp:19},providers)};
 assert.equal(runWorkerDeparture(rule,context,options).applied,10);
 assert.equal(local.get(0xc34ce87f).amount,0);assert.equal(options.pool.transactions.size,10);
 for(const transaction of options.pool.transactions.values())assert.equal(transaction.bins.get(0xc86636f4).amount,1);
 assert.throws(()=>nativeCarAgentTest(rule.agentTests[0],7,{contextForSink:()=>undefined}),/capacity/);
 assert.throws(()=>nativeCarAgentTest(rule.agentTests[0],7,{contextForSink:()=>route}),/attachment/);
});
