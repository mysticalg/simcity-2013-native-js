import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {AGENT_RESOURCE_FLAG,runUnitRule,specializeUnitRule} from '../src/unit-rules.js';
import {createTransactionInventory} from '../src/transactions.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
const json=path=>JSON.parse(readFileSync(path));
const source=json('assets/rules/agent-scope-source.json');
const definitions=json('assets/rules/destinations.json');
const arrival=json('assets/rules/arrivals.json').rules;
const snapshot=bins=>[...bins.bins].map(([key,value])=>[key,{...value}]);

test('27 independently named installed agent operand tables match the isolated compiled transaction flag',()=>{
  assert.equal(source.matches.length,27);assert.equal(source.flag,AGENT_RESOURCE_FLAG);
  assert.equal(source.textPackage,'HeroesAndVillains-Scripts_257365692.package');
  assert.equal(source.compiledSource.package,'HeroesAndVillains-Scripts_277156632.package');
  for(const match of source.matches){
    assert.equal(match.flags,0x02000000);assert.deepEqual(match.operands,source.rules[match.rule].scopes.nearby);
    assert.ok(match.commands.length);assert.ok(match.commands.every(c=>c.sourceLine>0));
    assert.match(match.aecSha256,/^[a-f0-9]{64}$/);
  }
  assert.ok(source.matches.some(m=>m.name==='HeroBase_MaxisManReturn'));
  assert.ok(source.matches.some(m=>m.commands.some(c=>c.mode==='out')));
  const census=source.guardedMainOperandCensus;
  assert.equal(census.sha256,json('assets/rules/arrivals.json').source.sha256);
  assert.equal(census.negativeInputRules,809);assert.equal(census.negativeInputOperations,843);
  assert.deepEqual(census.values,{'-1':835,'-2':7,'-6':1});
  const example=census.examples.find(row=>row.rule==='b0e0efca');
  assert.deepEqual({resource:example.resource,input:example.input,output:example.output},arrival['b0e0efca'].scopes.local[0]);
});

test('literal original return transfers between transaction and local inventory without touching nearby-unit bins',()=>{
  const match=source.matches.find(m=>m.name==='HeroBase_MaxisManReturn'),rule=source.rules[match.rule];
  const resource=rule.scopes.nearby[0].resource;
  const local=new ResourceBins([[resource,0,1]]),agent=new ResourceBins([[resource,1,1]]),nearby=new ResourceBins([[resource,50,50]]);
  const global=new ResourceBins(rule.scopes.global.map((op,index)=>[op.resource,index?7:1,index?7:1]));
  const result=runUnitRule(rule,{local,agent,nearby,global});
  assert.equal(result.ok,true);assert.equal(result.applied,1);
  assert.equal(local.get(resource).amount,1);assert.equal(agent.get(resource).amount,0);assert.equal(nearby.get(resource).amount,50);
  assert.deepEqual(result.changes.map(c=>c.scope),['local','agent','global','global']);
  assert.ok([...global.bins.values()].every(bin=>bin.amount===0));
  const before=snapshot(local);assert.equal(runUnitRule(rule,{local,agent,nearby,global}).ok,false);assert.deepEqual(snapshot(local),before);
});

test('transaction scope never falls back to nearby units or aliases a building inventory',()=>{
  const rule=source.rules[source.matches.find(m=>m.name==='HeroBase_MaxisManReturn').rule],id=rule.scopes.nearby[0].resource;
  const local=new ResourceBins([[id,0,1]]),nearby=new ResourceBins([[id,1,1]]);
  assert.throws(()=>runUnitRule(rule,{local,nearby}),/native transaction inventory/);
  assert.throws(()=>runUnitRule(rule,{local,agent:local}),/aliased/);
  assert.throws(()=>runUnitRule(rule,{local,nearby,agent:nearby}),/aliased/);
  assert.equal(local.get(id).amount,0);assert.equal(nearby.get(id).amount,1);
});

test('all six original transport prototypes create independent inventories and never invent an initial commuter payload',()=>{
  const original=structuredClone(definitions);
  for(const [key,definition] of Object.entries(definitions.transports)){
    const first=createTransactionInventory(definitions,parseInt(key,16)),second=createTransactionInventory(definitions,parseInt(key,16));
    assert.equal(first.handler,definition.handler);assert.equal(first.bins.bins.size,definition.bins.length);
    for(const row of definition.bins)assert.deepEqual(first.bins.get(row.resource),{amount:row.amount,capacity:row.capacity});
    const row=definition.bins.find(r=>r.capacity>r.amount);assert.ok(row);
    first.bins.get(row.resource).amount++;
    assert.equal(second.bins.get(row.resource).amount,row.amount);
  }
  assert.deepEqual(definitions,original);
  assert.equal(createTransactionInventory(definitions,0x66b91bdf).bins.get(0xc86636f4).amount,0);
  const bad=structuredClone(definitions);bad.transports['66b91bdf'].bins=[];
  assert.throws(()=>createTransactionInventory(bad,0x66b91bdf),/output-derived/);
  bad.transports['66b91bdf'].bins=[{resource:1,amount:0,capacity:1},{resource:1,amount:0,capacity:1}];
  assert.throws(()=>createTransactionInventory(bad,0x66b91bdf),/Invalid original/);
  assert.throws(()=>createTransactionInventory(definitions,0xffffffff),/Missing original/);
});

test('intact original W1 worker-return resource rule accounts for an explicitly supplied arrived transaction',()=>{
  const local=initializeResourceBins(json('assets/rules/resource-init.json').assets['2c59d37e-e5bc6ecd']).bins;
  const transaction=createTransactionInventory(definitions,0x66b91bdf),rule=arrival['363704b5'];
  const global=selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),[0xb1731656]);
  const beforeGlobal=global.get(0xb1731656).amount;
  const before=snapshot(local);
  assert.equal(runUnitRule(rule,{local,global,agent:transaction.bins}).ok,false,'empty native prototype is not a dispatched worker');
  assert.deepEqual(snapshot(local),before);
  // Explicit arrival fixture: launch, travel and earlier lifecycle stages are not simulated here.
  local.get(0x03812cb3).amount=1;local.get(0xf3a42070).amount=1;
  transaction.bins.get(0xc86636f4).amount=1;
  const result=runUnitRule(rule,{local,global,agent:transaction.bins});
  assert.equal(result.ok,true);assert.equal(result.nextRule,'5f33f1b2');
  assert.equal(local.get(0xc34ce87f).amount,1);assert.equal(local.get(0x0439ad84).amount,1);
  assert.equal(local.get(0x03812cb3).amount,0);assert.equal(local.get(0xf3a42070).amount,0);
  assert.equal(transaction.bins.get(0xc86636f4).amount,0);assert.equal(global.get(0xb1731656).amount,beforeGlobal+1);
});

test('dynamic operand substitution uses the same explicit agent scope while unknown launch flags stay blocked',()=>{
  const rule=structuredClone(arrival['363704b5']);rule.fromBinCount=1;rule.raw[12]=1;
  rule.fromBinOperations=[{sourceScopeIndex:1,readRemainingCapacity:false,targetScopeIndex:1,writeMode:0,targetOperationIndex:0,sourceResource:0xc86636f4,rawSourceFlags:1,rawTargetFlags:1}];
  const agent=new ResourceBins([[0xc86636f4,1,1]]),nearby=new ResourceBins([[0xc86636f4,20,20]]);
  assert.equal(specializeUnitRule(rule,{agent,nearby}).scopes.nearby[0].input,1);
  const launch=json('assets/rules/commuters.json').rules['751b1a2e'],before=snapshot(agent);
  assert.throws(()=>runUnitRule(launch,{agent}),/Unsupported/);assert.deepEqual(snapshot(agent),before);
});
