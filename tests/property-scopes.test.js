import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ResourceBins} from '../src/bin-rules.js';
import {specializeResourceProperties} from '../src/resource-properties.js';
import {runUnitRule,runUnitRuleChain} from '../src/unit-rules.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins,globalBinDeclaration} from '../src/global-bins.js';
const json=path=>JSON.parse(readFileSync(path));
const source=json('assets/rules/property-scopes-source.json'),example=source.windExample;
const wind=0x66e9b6bc,power=0x757068cf,production=0x3eb59739,period=0x71e5d7ad;
const bins=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]));
const context=()=>({local:bins(example.localBins),global:bins(example.globalBins),floatProperties:example.floatProperties});
const snapshot=b=>structuredClone([...b.bins]);

test('all installed property slots fit the inferred four-table order, with unique map/global evidence',()=>{
 assert.deepEqual(source.scopeOrder,['local','nearby','map','global']);
 const counts=[685,200,77,620],unique=[467,77,74,406];
 for(let i=0;i<4;i++){
  const census=source.census[7+i],scope=source.scopeOrder[i],mask=1<<i;
  assert.equal(census.operations,counts[i]);assert.equal(census.rows.length,counts[i]);
  assert.equal(census.valid[scope],counts[i]);assert.equal(census.unique[scope],unique[i]);
  assert.ok(census.rows.every(row=>(row[4]&mask)!==0));
  assert.equal(census.rows.filter(row=>row[4]===mask).length,unique[i]);
 }
 assert.deepEqual(source.census['10'].modes,{'0':206,'1':319,'2':80,'4':15});
 assert.equal(source.source.sha256,json('assets/rules/wind.json').source.sha256);
 assert.equal(source.ui.resourcePowerProduction,production);
 assert.equal(source.ui.sha256,json('assets/rules/unit-controls-source.json').uiSource.sha256);
});

test('selected original wind bins and observations agree with full initialization and retained input hashes',()=>{
 for(const file of example.files)assert.equal(createHash('sha256').update(readFileSync(file.file)).digest('hex'),file.sha256);
 const definition=json('assets/rules/resource-init.json').assets[example.asset],full=initializeResourceBins(definition).bins;
 assert.deepEqual(example.floatProperties,definition.floatProperties);
 for(const row of example.localBins)assert.deepEqual(full.get(row.resource),{amount:row.amount,capacity:row.capacity});
 const global=selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),example.globalBins.map(row=>row.resource));
 for(const row of example.globalBins)assert.deepEqual(global.get(row.resource),{amount:row.amount,capacity:row.capacity});
 assert.deepEqual(global.get(period),{amount:1440,capacity:1440});
 assert.equal(example.floatProperties['0afb9883'],2);
});

test('map selector specializes only its resource operand while spatial actions remain guarded',()=>{
 const original=source.examples['685099ad'],rule=structuredClone(original),instruction=rule.propertyOperations.find(op=>op.opId===9);
 rule.propertyOperations=[instruction];
 const key=instruction.property.toString(16).padStart(8,'0'),resolved=specializeResourceProperties(rule,{[key]:7});
 assert.equal(resolved.scopes.map[0].output,7);assert.equal(resolved.scopes.map[0].input,0);
 for(const scope of ['local','nearby','global'])assert.deepEqual(resolved.scopes[scope],original.scopes[scope]);
 assert.equal(rule.scopes.map[0].output,0,'source stays unchanged');
 assert.equal(specializeResourceProperties(rule,{}, {complete:true}).scopes.map[0].output,0);
 assert.throws(()=>specializeResourceProperties(original,{}, {complete:true}),/Unsupported/,'map key op15 remains mandatory');
 assert.throws(()=>runUnitRule(original,{floatProperties:{[key]:7}}),/Unsupported/);
});

test('original global-only cost-shaped condition uses a Unit Float without consuming treasury',()=>{
 const rule=source.examples['6cfdf716'],definition=json('assets/rules/resource-init.json').assets[example.asset];
 assert.equal(rule.scopes.global[0].resource,0x37964372);assert.equal(rule.propertyOperations[0].property,0x0a8a41da);
 const cost=definition.floatProperties['0a8a41da'],declaration=globalBinDeclaration(json('assets/rules/global-bins.json'),0x37964372);
 assert.ok(Number.isInteger(cost)&&cost>0);
 for(const amount of [cost-1,cost,cost+1]){
  const global=new ResourceBins([[0x37964372,amount,declaration.capacity]]),result=runUnitRule(rule,{global,floatProperties:definition.floatProperties});
  assert.equal(result.ok,amount>=cost);assert.equal(global.get(0x37964372).amount,amount);
 }
 assert.throws(()=>specializeResourceProperties(source.examples['7843f0d8'],{}, {complete:true}),/Missing native key-property state/,'key op14 is not replaced by a guessed zero');
});

test('intact three-rule turbine production chain retains original normalization and clears its transmit bin',()=>{
 for(const [amount,generated,cleared] of [[3,0,0],[4,28800,40],[8,57600,80]]){
  const ctx=context();ctx.local.get(wind).amount=amount;
  const {trace}=runUnitRuleChain(example.rules,'c06ee7f8',ctx);
  assert.deepEqual(trace.map(row=>row.id),['c06ee7f8','e6972b5a','e6972b5b']);
  assert.deepEqual(trace.map(row=>row.applied),[Math.floor(amount/4),720,cleared]);
  assert.equal(ctx.local.get(production).amount,generated);assert.equal(ctx.global.get(production).amount,generated);
  assert.equal(ctx.local.get(power).amount,0);assert.equal(ctx.local.get(wind).amount,amount);
  assert.equal(ctx.global.get(period).amount,1440);
 }
});

test('separately invoked original reset and production roots replace prior normalized output without double counting',()=>{
 const ctx=context();
 for(let i=0;i<2;i++){
  assert.equal(runUnitRule(example.rules.f148ba4c,ctx).ok,true);
  assert.equal(ctx.local.get(production).amount,0);assert.equal(ctx.global.get(production).amount,0);
  assert.equal(runUnitRule(example.rules['4456e083'],ctx).nextRule,'5b81899c');
  assert.equal(ctx.local.get(wind).amount,6);
  runUnitRuleChain(example.rules,'c06ee7f8',ctx);
  assert.equal(ctx.local.get(production).amount,28800);assert.equal(ctx.global.get(production).amount,28800);
  assert.equal(ctx.local.get(0x904a24e5).amount,0,'no animation gate or phase controller was bypassed');
 }
 const gate=json('assets/rules/wind.json').rules['0ecb8637'],before=snapshot(ctx.local);
 assert.throws(()=>runUnitRule(gate,ctx),/Unsupported/);assert.deepEqual(snapshot(ctx.local),before);
});

test('new scope selectors retain incomplete-property, mode, slot and integer-conversion guards',()=>{
 const original=example.rules.e6972b5a,key='0afb9883';
 assert.throws(()=>specializeResourceProperties(original,{}),/Incomplete/);
 assert.deepEqual(specializeResourceProperties(original,{}, {complete:true}).scopes,original.scopes);
 for(const change of [op=>op.opId=11,op=>op.data32=1,op=>op.data16=99,...[3,4,6].map(mode=>op=>op.data8=mode)]){
  const bad=structuredClone(original);change(bad.propertyOperations[0]);
  assert.throws(()=>specializeResourceProperties(bad,{[key]:2}));
 }
 for(const value of [2.5,Infinity,NaN,2147483648,-1])assert.throws(()=>specializeResourceProperties(original,{[key]:value}));
 assert.equal(original.scopes.global[0].input,8);assert.equal(original.scopes.global[0].output,8);
});
