import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeResourceBins} from '../src/resource-init.js';
import {createTransactionInventory} from '../src/transactions.js';
import {countUnitRule,runUnitRule} from '../src/unit-rules.js';
import {validateUnitEvents} from '../src/unit-events.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const fixture=json('./fixtures/native-worker-arrival-branch.json'),initial=json('../assets/rules/resource-init.json'),worker=json('./fixtures/native-worker-departure.json');
function setup(tradingAmount=0){
 const local=initializeResourceBins(initial.assets['b5923139-a8a8d19e']).bins;
 const tx=createTransactionInventory({format:1,transports:{'66b91bdf':worker.prototype}},0x66b91bdf);
 const original=tx.bins.get(0xff635ee8);assert.equal(original.amount,0);assert.equal(original.capacity,1);
 if(tradingAmount)tx.bins.set(0xff635ee8,tradingAmount,original.capacity);
 return{local,agent:tx.bins,boundTransaction:tx};
}
function snapshot(context){return{local:structuredClone([...context.local.bins]),agent:structuredClone([...context.agent.bins])};}

test('actual non-trading worker arrival follows its empty failure branch without executing the unsupported trading-only success event',()=>{
 const rule=fixture.rule,context=setup(),before=snapshot(context);
 assert.equal(rule.id,'6273d02f');assert.equal(rule.raw[1],0x02000000);
 assert.equal(rule.successEvents[0].type,3);assert.deepEqual(rule.failureEvents,[]);
 assert.equal(countUnitRule(rule,context).count,0);
 const result=runUnitRule(rule,context);
 assert.equal(result.ok,false);assert.equal(result.nextRule,'c85dc997');assert.deepEqual(result.events,[]);
 assert.deepEqual(snapshot(context),before);
 assert.throws(()=>validateUnitEvents(rule),/Unsupported native unit event/,'whole-program validation remains strict');
});

test('taking that unsupported trading success event still fails before either inventory changes',()=>{
 const rule=fixture.rule,context=setup(1),before=snapshot(context);
 assert.equal(countUnitRule(rule,context).count,1);
 assert.throws(()=>runUnitRule(rule,context),/Unsupported native unit event/);
 assert.deepEqual(snapshot(context),before);
});

test('malformed event tables remain errors even when their action branch is not selected',()=>{
 const rule=structuredClone(fixture.rule),context=setup(),before=snapshot(context);
 delete rule.successEvents;
 assert.throws(()=>runUnitRule(rule,context),/Missing decoded native unit events/);
 assert.deepEqual(snapshot(context),before);
});

test('a present failure offset retains the original failure-audio consumer guard on success sounds',()=>{
 const rule=structuredClone(fixture.rule),context=setup(),before=snapshot(context);
 rule.raw[24]=0;
 assert.throws(()=>runUnitRule(rule,context),/Unsupported native unit event/);
 assert.deepEqual(snapshot(context),before);
});
