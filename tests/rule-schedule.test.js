import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {specializeRuleSchedule} from '../src/rule-schedule.js';
const water=JSON.parse(readFileSync(new URL('../assets/rules/water.json',import.meta.url)));
test('registered water entries specialize base rate eight to the installed tower Float rate two',()=>{
 assert.equal(water.floatProperties['0c09da83'],2);
 const registered=water.registrations['08080d58'].map(row=>row[0].toString(16).padStart(8,'0'));
 for(const id of ['0e1b2486','f955d0b2']) {
  assert.ok(registered.includes(id));const rule=water.rules[id];assert.equal(rule.schedule.rate,8);
  assert.deepEqual(rule.propertyOperations.map(p=>[p.property,p.multiplier,p.addend,p.opId]),[[0x0c09da83,1,0,0]]);
  const resolved=specializeRuleSchedule(rule,water.floatProperties);assert.equal(resolved.schedule.rate,2);assert.equal(rule.schedule.rate,8);
 }
 assert.equal(water.rules.b78dd3be.schedule,null);
 assert.ok(!registered.includes('b78dd3be'),'chained production is not an independent periodic entry');
});
test('schedule specialization cannot guess missing properties, convert unsupported rates or apply other property modes',()=>{
 const rule=water.rules['0e1b2486'];
 assert.throws(()=>specializeRuleSchedule(rule,{}),/Missing native Float/);
 for(const value of [0,-1,1.5,Infinity])assert.throws(()=>specializeRuleSchedule(rule,{'0c09da83':value}));
 const unknown=structuredClone(rule);unknown.propertyOperations[0].opId=1;assert.throws(()=>specializeRuleSchedule(unknown,water.floatProperties),/Unsupported/);
 assert.equal(rule.schedule.rate,8);
});
test('water registrations retain event categories and the full bounded graph resolves through transport boundaries',()=>{
 assert.ok(water.registrations['08327d49'].length);assert.equal(Object.keys(water.rules).length,65);
 const seen=new Set(),pending=Object.values(water.registrations).flat().map(r=>r[0].toString(16).padStart(8,'0'));
 while(pending.length){const id=pending.pop();if(['00000000','ffffffff'].includes(id)||seen.has(id))continue;seen.add(id);const rule=water.rules[id];assert.ok(rule,id);if(!rule.transports.length)pending.push(rule.onSuccessRule,rule.onFailRule);}
 assert.equal(seen.size,65);
});
import {runUnitRule} from '../src/unit-rules.js';
import {initializeResourceBins} from '../src/resource-init.js';
test('decoded resource-property substitutions cannot be ignored by explicit unit execution',()=>{
 const definitions=JSON.parse(readFileSync(new URL('../assets/rules/resource-init.json',import.meta.url)));
 const {bins}=initializeResourceBins(definitions.assets[water.asset]);
 const before=JSON.stringify([...bins.bins]);
 assert.throws(()=>runUnitRule(water.rules['59f74513'],{local:bins,localFlags:0n}),/Unsupported native property specialization/);
 assert.equal(JSON.stringify([...bins.bins]),before);
});
