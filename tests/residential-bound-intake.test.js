import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {countResidentialConstructionRule,runResidentialConstructionRule,nativeQueueBoundRuleTransaction} from '../src/residential-construction-actions.js';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url))),fixture=read('./fixtures/native-residential-bound-intake.json'),rules=read('../assets/rules/home-completion.json').rules;
const make=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]),{allowOverCapacity:true}),snapshot=bins=>[...bins.bins].map(([resource,row])=>({resource,...row}));
test('180 whole original bound intake actions forward the same genuine resident transaction and preserve zero-application selectors',()=>{
 assert.equal(fixture.cases.length,180);
 for(const row of fixture.cases){
  const rule=rules[row.rule],context={local:make(row.initialLocal),localFlags:BigInt(row.initialFlags[0])|(BigInt(row.initialFlags[1])<<32n),unitPropertyView:{selector:0,alternateGroup:0,base:{instance:1,group:1,properties:{}},lookup:()=>null},onPropertyViewChanged(){}},transaction={id:0,sourceRuleIndex:77,handler:0x54abdf8c,bins:make(row.prototype.bins)},state={transactionGenerations:[2],unitState584:Array(8).fill(26),suppressDeferredByte:0,deferred:[]};let bound=row.hasBound?transaction:null;
  const services={boundTransaction:()=>bound,setBoundTransaction:value=>{bound=value;},forwardTransaction:(id,rule)=>nativeQueueBoundRuleTransaction(state,id,7,0),createTransaction:()=>assert.fail('Original bound intake must retain the current resident transaction'),requestCompletion:()=>assert.fail('Original bound intake must retain the current resident transaction')};
  const counted=countResidentialConstructionRule(rule,context,services);assert.equal(counted.eligible??!!counted.count,row.eligible);assert.equal(counted.count,row.applied);const result=runResidentialConstructionRule(rule,context,services);assert.equal(result.ok,row.eligible);assert.deepEqual(snapshot(context.local),row.expectedLocal);assert.equal(bound?.id??-1,row.boundAfter);assert.equal(context.unitPropertyView.selector,row.selector);assert.deepEqual(state.deferred.map(q=>[q.kind,q.transaction,q.stamp,q.ruleIndex>>>0,q.targetUnit>>>0,q.targetStamp]),row.queue);assert.deepEqual(row.created,[]);
 }
});
