import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCoreSinkCapacity,nativeCoreSinkLimit} from '../src/core-sink-capacity.js';
import {nativeRefreshCoreUnitSinks} from '../src/core-sink-refresh.js';

const source=JSON.parse(readFileSync(new URL('./fixtures/native-core-sink-capacity.json',import.meta.url)));
function owner(row){
 const state={
  units:row.units.map(unit=>({activeByte:unit.activeByte,controlWords:[...unit.flags],
   binEntries:structuredClone(unit.bins),connectedIndices:[...row.connected]})),
  globalControlWords:[...row.globalFlags],
 };
 const sink={masks:[...row.sink.masks],raw2c:row.sink.resourceIndex,raw54:row.sink.modifier,
  flag50:Number(row.sink.invert),flag51:Number(row.sink.connected)};
 const binding={resourceBinIndex:row.binding.resourceBinIndex,amountTests:row.binding.amountTests,
  binTests:row.binding.checks.map(test=>({...test,invert:Number(test.invert)}))};
 const providers={sinkDefinition:index=>{assert.equal(index,0);return sink;},
  connectedUnitIndices:index=>{assert.equal(index,0);return row.connected;}};
 return{state,sink,binding,providers};
}

test('320 complete original capacity and limit pairs retain global/local flags, connected checks, modifiers and saturation',()=>{
 assert.equal(source.cases.length,320);assert.equal(source.connectedSum,'005cc170');assert.equal(source.lookup,'0058ec70');
 for(const row of source.cases){
  const {state,binding,providers}=owner(row.input),before=structuredClone(state);
  assert.equal(nativeCoreSinkCapacity(state,0,0,binding,providers),row.capacity);
  assert.equal(nativeCoreSinkLimit(state,0,0,binding,providers),row.limit);
  assert.deepEqual(state,before);
 }
});

test('the core sink refresh uses the recovered producers directly and sees later resource changes',()=>{
 const row=source.cases.find(row=>row.capacity>0&&!row.input.sink.connected&&!row.input.sink.invert&&
  row.input.binding.resourceBinIndex>=0&&row.input.binding.amountTests.every(test=>test.amount<0)&&
  row.input.binding.checks.every(check=>check.binIndex!==row.input.binding.resourceBinIndex));
 assert.ok(row);
 const {state,binding,providers}=owner(row.input);
 state.units[0].definitionIndex=0;state.units[0].deliveryRules=[{targetIndex:0}];
 state.targetRecords=[{sinkIndex:0,capacity:-1,limit10:-1}];
 providers.unitDefinition=index=>{assert.equal(index,0);return{deliveryBindings:[binding]};};
 nativeRefreshCoreUnitSinks(state,0,true,providers);
 assert.deepEqual(state.targetRecords,[{sinkIndex:0,capacity:row.capacity,limit10:row.limit}]);
 const bin=state.units[0].binEntries[binding.resourceBinIndex];bin.amount++;
 nativeRefreshCoreUnitSinks(state,0,false,providers);
 assert.equal(state.targetRecords[0].capacity,row.capacity-1);
 assert.equal(state.targetRecords[0].limit10,row.limit);
});
