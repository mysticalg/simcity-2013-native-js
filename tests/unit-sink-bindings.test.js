import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnitSinkBinding,nativeFinalizeUnitSinkBindings} from '../src/unit-sink-bindings.js';
import {nativeRegisterCoreUnitSinks} from '../src/core-sink-registration.js';
import {coreTargetInitialPosition} from '../src/city-transport-runtime.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-sink-bindings.json',import.meta.url)));
test('192 complete original Unit definition binding finalizations retain native bin indices and local/connected gates',()=>{
 assert.equal(fixture.cases.length,192);assert.deepEqual(fixture.range,['00622787','00622930']);
 for(const row of fixture.cases){
  const bindings=structuredClone(row.input.bindings),bins=structuredClone(row.input.bins);
  nativeFinalizeUnitSinkBindings(bindings,bins,{sinkDefinition:index=>row.input.sinks[(index+1)%5]});
  assert.deepEqual(bindings,row.expected);assert.deepEqual(bins,row.input.bins);
 }
});

test('the actual binding producer feeds original target capacity and registration without supplied bound indices or checks',()=>{
 const bins=[{resourceIndex:2,amount:3,capacity:10},{resourceIndex:7,amount:4,capacity:8}];
 const sink={raw2c:2,raw54:0,flag50:0,flag51:0,masks:Array(8).fill(0),checks:[{index:7,flag0:0,flag1:0}]};
 const binding=nativeUnitSinkBinding();Object.assign(binding,{sinkIndex:0,actionRuleIndex:15});
 const definition={deliveryBindings:nativeFinalizeUnitSinkBindings([binding],bins,{sinkDefinition:()=>sink})};
 assert.equal(binding.resourceBinIndex,0);assert.deepEqual(binding.amountTests,[{binIndex:1,amount:0}]);
 const unit={activeByte:1,definitionIndex:0,controlWords:[0,0],binEntries:bins,connectedIndices:[],deliveryRules:[{targetIndex:-1,instanceIndex:-1}],frame:{flags:0,scale:1,position:[100,200,3],axes:[1,0,0,0,1,0,0,0,1]}};
 const state={units:[unit],targetRecords:[],targetPool:{size:0,free:[]},globalControlWords:[0,0],sinkObservers:[],sinkHandlers:[],busy:0};
 nativeRegisterCoreUnitSinks(state,0,coreTargetInitialPosition,{sinkDefinition:()=>sink,unitDefinition:()=>definition});
 assert.deepEqual(state.targetRecords,[{sinkIndex:0,unitIndex:0,ruleIndex:0,capacity:7,limit10:10,position:[100,200,3]}]);
 assert.equal(unit.deliveryRules[0].targetIndex,0);
});
