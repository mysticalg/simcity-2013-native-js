import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ResourceBins,countBinRule,runBinRule,INT32_MAX} from '../src/bin-rules.js';
import {runUnitRule} from '../src/unit-rules.js';
import {initializeResourceBins} from '../src/resource-init.js';
const json=p=>JSON.parse(readFileSync(p));
const source=json('assets/rules/free-capacity-source.json');
const binRule=(operations,extra={})=>({operations,minApply:0,maxApply:0,...extra});

test('original literal free command matches signed little-endian operands and the complete compiled record',()=>{
  const record=readFileSync('tests/fixtures/free-capacity-rule.bin'),ops=readFileSync('tests/fixtures/free-capacity-ops.bin');
  assert.equal(createHash('sha256').update(record).digest('hex'),source.fixture.recordSha256);
  assert.equal(createHash('sha256').update(ops).digest('hex'),source.fixture.operandsSha256);
  assert.deepEqual(Array.from({length:36},(_,i)=>record.readUInt32BE(i*4)),source.rule.raw);
  assert.deepEqual(Array.from({length:2},(_,i)=>({resource:ops.readUInt32LE(i*12),input:ops.readInt32LE(i*12+4),output:ops.readInt32LE(i*12+8)})),source.rule.scopes.local);
  assert.equal(source.rule.id,'44e229a5');assert.equal(source.rule.byteOffset,1709);
  assert.deepEqual(source.textSource.commands,['priority 100','maxApplyCount','local Police free 1','local FrenchPatrolCar in 1']);
});

test('intact original synchronization rule checks free capacity without inventing Police resources',()=>{
  const police=source.rule.scopes.local[0].resource,car=source.rule.scopes.local[1].resource;
  const local=new ResourceBins([[police,2,5],[car,7,10]]);
  const result=runUnitRule(source.rule,{local});
  assert.equal(result.applied,3);assert.equal(result.ok,true);
  assert.equal(local.get(police).amount,2);assert.equal(local.get(car).amount,4);
  assert.deepEqual(result.changes.map(c=>[c.before,c.after]),[[2,2],[7,4]]);
  local.get(police).amount=5;assert.equal(runUnitRule(source.rule,{local}).ok,false);
  assert.equal(local.get(car).amount,4);
});

test('free-N checks respect capacity, shared application limits and source-observed signed magnitudes',()=>{
  for(const required of [1,2,6]){
    const bins=new ResourceBins([[1,3,20],[2,100,100]]);
    const rule=binRule([{resource:1,input:-required,output:0},{resource:2,input:1,output:0}]);
    const count=Math.floor(17/required);assert.equal(countBinRule(rule,bins).count,count);
    assert.equal(runBinRule(rule,bins).applied,count);assert.equal(bins.get(1).amount,3);assert.equal(bins.get(2).amount,100-count);
    assert.equal(countBinRule({...rule,minApply:count+1},bins).count,0);
    assert.equal(countBinRule({...rule,maxApply:1},bins).count,1);
  }
  const over=new ResourceBins([[1,4,3]],{allowOverCapacity:true});
  assert.equal(countBinRule(binRule([{resource:1,input:-1,output:0}]),over).count,0);
  assert.equal(countBinRule(binRule([{resource:1,input:-1,output:0}]),new ResourceBins([[1,0,0]])).count,0);
  const boundary=new ResourceBins([[1,0,INT32_MAX]]),rule=binRule([{resource:1,input:-INT32_MAX,output:0}]);
  assert.equal(runBinRule(rule,boundary).applied,1);assert.equal(boundary.get(1).amount,0);
});

test('original worker-arrival free-slot gate leaves the native initialized bin unchanged on either branch',()=>{
  const rule=json('assets/rules/arrivals.json').rules['b0e0efca'];
  const local=initializeResourceBins(json('assets/rules/resource-init.json').assets['87ed3af0-5a52743f']).bins;
  const bin=local.get(0x5378d6f9);assert.deepEqual(bin,{amount:0,capacity:40});
  let result=runUnitRule(rule,{local});assert.equal(result.ok,true);assert.equal(result.nextRule,'6273d02f');assert.equal(bin.amount,0);
  bin.amount=40;result=runUnitRule(rule,{local});assert.equal(result.ok,false);assert.equal(result.nextRule,'2ae72b05');assert.equal(bin.amount,40);
});

test('mixed signed variants remain guarded before any resource writes',()=>{
  const bins=new ResourceBins([[1,1,10]]);
  for(const [input,output] of [[-1,1],[-1,-2],[-2147483648,0]])
    assert.throws(()=>runBinRule(binRule([{resource:1,input:1,output:0},{resource:1,input,output}]),bins),/Unsupported/);
  assert.equal(bins.get(1).amount,1);
});
