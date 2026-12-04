import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ResourceBins,INT32_MAX,countBinRule,substituteBinOperand} from '../src/bin-rules.js';
import {runUnitRule,specializeUnitRule} from '../src/unit-rules.js';
import {runGlobalRule,specializeGlobalRule} from '../src/global-rules.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {initializeResourceBins} from '../src/resource-init.js';
const json=p=>JSON.parse(readFileSync(p));
const program=json('assets/rules/dynamic-predicates-source.json');
const snapshot=b=>[...b.bins].map(([id,bin])=>[id,{...bin}]);

test('eight original macro expansions and a literal patrol threshold match exact serialized dynamic rows',()=>{
  assert.equal(program.cases.filter(c=>c.kind==='atMost').length,8);
  assert.equal(program.cases.filter(c=>c.kind==='atLeast').length,1);
  for(const entry of program.cases){
    const bytes=Buffer.from(entry.dynamicBytes,'hex'),row=entry.rule.fromBinOperations[0];
    assert.equal(bytes.length,8);assert.equal(bytes[0],row.rawSourceFlags);assert.equal(bytes[1],row.rawTargetFlags);
    assert.equal(bytes.readUInt16LE(2),row.targetOperationIndex);assert.equal(bytes.readUInt32LE(4),row.sourceResource);
    assert.equal(row.writeMode,entry.kind==='atMost'?3:4);assert.match(entry.source.sha256,/^[0-9a-f]{64}$/);
  }
  assert.deepEqual(program.mainModeCounts.unit,{'0':6014,'2':4328,'3':64,'4':562,'5':367});
  assert.equal(program.mainSource.sha256,json('assets/rules/arrivals.json').source.sha256);
  assert.equal(Object.keys(program.globalRules).length,16);
});

test('all original atMost rules retain their inclusive boundary and native branches without consuming bins',()=>{
  for(const entry of program.cases.filter(c=>c.kind==='atMost')){
    const rule=entry.rule,source=rule.fromBinOperations[0].sourceResource,target=rule.scopes.global[0].resource;
    const local=new ResourceBins([[source,5,10]]),global=new ResourceBins([[target,4,10]]);
    const before=structuredClone(rule);
    for(const [amount,ok] of [[4,true],[5,true],[6,false]]){
      global.get(target).amount=amount;const state=snapshot(global),result=runUnitRule(rule,{local,global});
      assert.equal(result.ok,ok);assert.equal(result.nextRule,ok?rule.onSuccessRule:rule.onFailRule);
      assert.deepEqual(snapshot(global),state);assert.equal(local.get(source).amount,5);
    }
    local.get(source).amount=0;global.get(target).amount=0;assert.equal(runUnitRule(rule,{local,global}).ok,true);
    global.get(target).amount=1;assert.equal(runUnitRule(rule,{local,global}).ok,false);
    assert.deepEqual(rule,before);
  }
});

test('literal connected atLeast substitution sets both operands while the original patrol gates remain mandatory',()=>{
  const {rule}=program.cases.find(c=>c.kind==='atLeast'),source=rule.fromBinOperations[0].sourceResource;
  const local=new ResourceBins([[source,5,10]]),resolved=specializeUnitRule(rule,{local});
  const op=resolved.scopes.nearby[0];assert.equal(op.input,5);assert.equal(op.output,5);
  assert.deepEqual(rule.scopes.nearby[0],{resource:op.resource,input:999999,output:999999});
  const check={operations:[op],minApply:1,maxApply:1};
  assert.equal(countBinRule(check,new ResourceBins([[op.resource,4,10]])).count,0);
  assert.equal(countBinRule(check,new ResourceBins([[op.resource,5,10]])).count,1);
  const before=snapshot(local);assert.throws(()=>runUnitRule(rule,{local}),/Unsupported/);assert.deepEqual(snapshot(local),before);
  assert.equal(rule.agentTests.length,2);assert.equal(rule.raw[1],0x80000000);
});

test('original turbine contribution substitutes its non-consuming threshold without bypassing connected-unit dispatch',()=>{
  const wind=json('assets/rules/wind.json'),rule=wind.rules['61f012d8'];
  const local=initializeResourceBins(json('assets/rules/resource-init.json').assets[wind.asset]).bins;
  const previous=rule.fromBinOperations[0].sourceResource;
  local.get(0x757068cf).amount=40;local.get(previous).amount=10;
  const resolved=specializeUnitRule(rule,{local});
  assert.deepEqual(resolved.scopes.local[0],{resource:0x757068cf,input:10,output:10});
  assert.deepEqual(resolved.scopes.local[1],{resource:previous,input:10,output:40});
  const before=snapshot(local);assert.throws(()=>runUnitRule(rule,{local}),/Unsupported/);assert.deepEqual(snapshot(local),before);
});

test('original global upper and lower tests execute with observed amounts and declared capacities',()=>{
  const definitions=json('assets/rules/global-bins.json'),state=json('assets/regions/cape-trinity/1027-globals.json');
  const bins=selectedGlobalBins(definitions,state,[0x22762f92,0x71cb8478,0x79cb90f6]);
  for(const row of program.globalExample.bins)assert.deepEqual(bins.get(row.resource),{amount:row.amount,capacity:row.capacity});
  for(const source of program.globalExample.sources)assert.equal(createHash('sha256').update(readFileSync(source.file)).digest('hex'),source.sha256);
  assert.equal(bins.get(0x22762f92).amount,90);assert.equal(bins.get(0x71cb8478).amount,160);assert.equal(bins.get(0x79cb90f6).amount,30);
  for(const id of ['1361f251','c010ea52']){const before=snapshot(bins);assert.equal(runGlobalRule(program.globalRules[id],{bins}).ok,true);assert.deepEqual(snapshot(bins),before);}
  bins.get(0x22762f92).amount=161;assert.equal(runGlobalRule(program.globalRules['1361f251'],{bins}).ok,false);
  bins.get(0x22762f92).amount=29;assert.equal(runGlobalRule(program.globalRules['c010ea52'],{bins}).ok,false);
  assert.throws(()=>selectedGlobalBins(definitions,state,[0x6066c082]),/Missing or unsupported original global amount/);
});

test('signed range overflow, unknown modes and malformed substitutions fail without writing source state',()=>{
  const rule=program.cases[0].rule,id=rule.fromBinOperations[0].sourceResource;
  const local=new ResourceBins([[id,INT32_MAX,INT32_MAX]]),target=rule.scopes.global[0].resource,global=new ResourceBins([[target,1,INT32_MAX]]);
  assert.throws(()=>runUnitRule(rule,{local,global}),/range boundary/);assert.equal(global.get(target).amount,1);
  local.get(id).amount=INT32_MAX-1;assert.equal(specializeUnitRule(rule,{local}).scopes.global[0].output,-INT32_MAX);
  const op={resource:1,input:0,output:0},before=structuredClone(op);
  for(const mode of [1,5,6])assert.throws(()=>substituteBinOperand(op,mode,1),/Unsupported/);
  assert.deepEqual(op,before);
  const bad=structuredClone(program.globalRules['1361f251']);bad.fromBinOperations[0].rawTargetFlags=0x50;
  assert.throws(()=>specializeGlobalRule(bad,global),/Unsupported/);assert.equal(global.get(target).amount,1);
});
