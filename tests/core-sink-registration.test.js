import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRegisterCoreUnitSinks} from '../src/core-sink-registration.js';
import {nativeRefreshCoreUnitSinks} from '../src/core-sink-refresh.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-sink-registration.json',import.meta.url)));
function setup(row){
 const input=row.input,source=input.source,events=[];
 const state={units:source.units.map(unit=>({activeByte:unit.activeByte,controlWords:[...unit.flags],binEntries:structuredClone(unit.bins),connectedIndices:[...source.connected]})),
  globalControlWords:[...source.globalFlags],targetPool:{size:input.initialSize,free:[...input.free]},
  targetRecords:Array.from({length:input.initialSize},()=>({sinkIndex:77,unitIndex:88,ruleIndex:99,capacity:11,limit10:22,position:[3,4,5]})),
  busy:input.busy,sinkObservers:[],sinkHandlers:[]};
 Object.assign(state.units[0],{definitionIndex:0,frame:structuredClone(input.frame),deliveryRules:input.sinkIndices.map(()=>({targetIndex:-1,instanceIndex:-1}))});
 const sink={masks:source.sink.masks,raw2c:source.sink.resourceIndex,raw54:source.sink.modifier,flag50:Number(source.sink.invert),flag51:Number(source.sink.connected)};
 const definition={deliveryBindings:input.sinkIndices.map(sinkIndex=>({sinkIndex,resourceBinIndex:source.binding.resourceBinIndex,amountTests:source.binding.amountTests,
  binTests:source.binding.checks.map(check=>({...check,invert:Number(check.invert)}))}))};
 const providers={unitDefinition:index=>{assert.equal(index,0);return definition;},sinkDefinition:index=>{assert.equal(index,0);return sink;},connectedUnitIndices:index=>{assert.equal(index,0);return source.connected;},sinkHandlerIndices:index=>{assert.equal(index,0);return[0];}};
 if(input.observerCount)state.sinkObservers.push((target,targetIndex)=>{assert.equal(target,state.targetRecords[targetIndex]);events.push({method:'observer',targetIndex,busy:state.busy});});
 if(input.handlerCount)state.sinkHandlers.push((targetIndex,unitIndex,bindingIndex,binding)=>events.push({method:'handler',targetIndex,unitIndex,bindingIndex,bindingPointerIndex:definition.deliveryBindings.indexOf(binding),busy:state.busy}));
 return{state,providers,events,definition};
}

test('96 whole original core sink registrations retain target allocation, capacity, float transforms and callback ordering',()=>{
 assert.equal(fixture.cases.length,96);assert.equal(fixture.allocator,'00623280');assert.equal(fixture.constructor,'00623990');
 for(const row of fixture.cases){
  const {state,providers,events}=setup(row);
  nativeRegisterCoreUnitSinks(state,0,row.input.templatePosition,providers);
  assert.deepEqual({targets:state.targetRecords,targetPool:state.targetPool,deliveryRules:state.units[0].deliveryRules,busy:state.busy,events},row.expected);
 }
});

test('registered target records are the same live destination objects updated by core resource refresh',()=>{
 const row=fixture.cases.find(row=>row.input.sinkIndices.filter(index=>index>=0).length===1&&row.expected.targets.some(target=>target.capacity>0&&target.sinkIndex===0)),{state,providers}=setup(row);
 nativeRegisterCoreUnitSinks(state,0,row.input.templatePosition,providers);
 const target=state.targetRecords.find(target=>target.sinkIndex===0);
 state.units[0].activeByte=0;
 nativeRefreshCoreUnitSinks(state,0,false,providers);
 assert.equal(target.capacity,0);assert.equal(state.targetRecords[state.units[0].deliveryRules.find(row=>row.targetIndex>=0).targetIndex],target);
});

test('sink registration reads current observer and handler owners while preserving source loop counts',()=>{
 const row=fixture.cases.find(row=>row.input.sinkIndices.length===1&&row.input.sinkIndices[0]>=0),{state,providers}=setup(row),calls=[];
 state.sinkObservers=[()=>{calls.push('first');state.sinkObservers[1]=()=>calls.push('replacement');state.sinkObservers.push(()=>calls.push('late'));},()=>calls.push('old')];
 state.sinkHandlers=[()=>calls.push('handler')];
 nativeRegisterCoreUnitSinks(state,0,row.input.templatePosition,providers);
 assert.deepEqual(calls,['first','replacement','handler']);assert.equal(state.busy,row.input.busy);
});
