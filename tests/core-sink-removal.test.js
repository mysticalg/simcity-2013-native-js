import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUnregisterCoreUnitSinks} from '../src/core-sink-removal.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-sink-removal.json',import.meta.url)));
test('96 whole original target removals retain observer guards, cache invalidation, source resets and free order',()=>{
 assert.equal(fixture.cases.length,96);for(const row of fixture.cases){const events=[],definition={deliveryBindings:row.bindings.map((_,i)=>({sinkIndex:i%3}))},unit={definitionIndex:0,deliveryRules:row.bindings.map(targetIndex=>({targetIndex,instanceIndex:-1}))},state={units:[unit],targetPool:{size:row.targets.length,free:[...row.free]},targetRecords:structuredClone(row.targets),busy:row.busy,sinkRemovalHandlers:[]};state.sinkRemovalObservers=Array.from({length:row.observers},(_,i)=>(target,key)=>events.push([i,key,state.busy,unit.deliveryRules[target.ruleIndex].targetIndex]));nativeUnregisterCoreUnitSinks(state,0,row.constructorPosition,{unitDefinition:()=>definition,sinkHandlerIndices:()=>assert.fail('Original empty handler branch should not resolve a handler')});assert.deepEqual({bindings:unit.deliveryRules.map(row=>row.targetIndex),targets:state.targetRecords,free:state.targetPool.free,events,busy:state.busy},row.expected);}
});
test('actual per-sink removal handlers observe the old target before reset and after guarded observers',()=>{
 const target={sinkIndex:2,unitIndex:0,ruleIndex:0,capacity:7,limit10:9,position:[1,2,3]},unit={definitionIndex:0,deliveryRules:[{targetIndex:0,instanceIndex:5}]},calls=[],state={units:[unit],targetRecords:[target],targetPool:{size:1,free:[]},busy:0,sinkRemovalObservers:[()=>calls.push(['observer',state.busy,target.capacity,unit.deliveryRules[0].targetIndex])],sinkRemovalHandlers:[key=>calls.push(['handler',state.busy,key,target.capacity])]};
 nativeUnregisterCoreUnitSinks(state,0,[0,0,0],{unitDefinition:()=>({deliveryBindings:[{sinkIndex:2}]}),sinkHandlerIndices:sink=>{assert.equal(sink,2);return[0];}});assert.deepEqual(calls,[['observer',1,7,-1],['handler',0,0,7]]);assert.equal(state.targetRecords[0],target);assert.deepEqual(target,{sinkIndex:-1,unitIndex:-1,ruleIndex:-1,capacity:0,limit10:0,position:[0,0,0]});assert.equal(unit.deliveryRules[0].instanceIndex,5);assert.deepEqual(state.targetPool.free,[0]);
});
