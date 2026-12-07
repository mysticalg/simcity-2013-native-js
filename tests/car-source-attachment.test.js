import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarSourceSupportsSink,nativeCarAlternateAdmissionAllowed,nativeCarPrepareSpawnPose,nativeCarAttachToSource} from '../src/car-source-attachment.js';
import {nativeAdmitQueuedCar} from '../src/car-road-admission.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-source-attachment.json',import.meta.url)));
const properties=values=>values===undefined||values===null?null:{get:key=>values[key]??null};
const initial=()=>({sinkIndex:3,position:[9,8,7],direction:[6,5,4]});

test('source sink/entry/exit support matches 57 complete original executions including required empty arrays',()=>{
 assert.equal(fixture.supportCases.length,57);
 for(const row of fixture.supportCases){
  const input=row.input,calls=[];
  const result=nativeCarSourceSupportsSink(4,3,input.outbound,{
   unitForIndex:index=>{calls.push(['unit',index]);return input.unitExists===false?null:{properties:properties(input.unitProperties)};},
   sinkForIndex:index=>{calls.push(['sink',index]);return {identity:99};},
  });
  assert.equal(result,row.expected.result);assert.deepEqual(calls,row.expected.calls);
 }
});

test('alternate source/sink predicates and source-definition veto match 182 complete original executions',()=>{
 assert.equal(fixture.alternateCases.length,182);
 for(const row of fixture.alternateCases){
  const input=row.input,calls=[];
  const result=nativeCarAlternateAdmissionAllowed(2,input.sinkIndex,{
   transactionUnit:(id,offset)=>{calls.push(['tx',id],['ref',id,offset]);return input.unitExists===false?null:{definitionId:77,properties:properties(input.unitProperties)};},
   sinkForIndex:index=>{calls.push(['sink',index]);return {properties:properties(input.sinkProperties)};},
   unitDefinitionProperties:identity=>{calls.push(['definition',identity]);return properties(input.definitionProperties);},
  });
  assert.equal(result,row.expected.result);assert.deepEqual(calls,row.expected.calls);
 }
});

test('source attachment preserves failure mutations, target ordering and by-reference kind in 96 original executions',()=>{
 assert.equal(fixture.attachmentCases.length,96);
 for(const row of fixture.attachmentCases){
  const input=row.input,calls=[],common={...initial(),sinkIndex:input.sinkIndex},actor={target44:42,marker:0};
  const result=nativeCarAttachToSource(common,2,input.sourceUnit,input.target,input.arg4,input.setTarget,input.commitPose,{
   getBaseActor:id=>{calls.push(['actor',id]);return actor;},
   unitForIndex:index=>{calls.push(['unit',index]);return {definitionId:77};},
   attachUnitGeometry:(kind,unit,id,index,sink,arg4,setTarget,base)=>{assert.equal(base,actor);assert.equal(id,2);assert.equal(unit.definitionId,77);assert.equal(kind.value,0x5dfe4d8c);calls.push(['geometry',index,sink,arg4,setTarget]);kind.value=input.kind;actor.marker=123;return input.attached;},
   commitAttachedPose:(base,id,arg4,kind)=>{assert.equal(base,actor);assert.equal(actor.target44,input.target);calls.push(['commit',id,arg4,kind]);actor.marker=456;},
  });
  assert.deepEqual({result,calls,target44:actor.target44,marker:actor.marker,position:common.position,direction:common.direction},row.expected);
 }
});

test('optional spawn pose uses the +10 source reference and preserves consumed sentinel points in 24 original executions',()=>{
 assert.equal(fixture.spawnCases.length,24);
 for(const row of fixture.spawnCases){
  const input=row.input,calls=[],common=initial();
  const result=nativeCarPrepareSpawnPose(common,2,{
   transactionUnitIndex:(id,offset)=>{calls.push(['tx',id],['resolve',id,offset]);return input.resolvedUnit;},
   visualUnitForIndex:index=>{calls.push(['visual',index]);return input.visualExists?{}:null;},
   sinkForIndex:index=>{calls.push(['sink',index]);return {identity:99};},
   consumeSpawnPose:(unit,identity)=>{calls.push(['consume',identity]);return input.found?{position:input.position,direction:input.direction}:null;},
   spawnPoseSentinel:input.sentinel,
  });
  assert.equal(result,row.expected.result);assert.deepEqual(calls,row.expected.calls);assert.deepEqual(common.position,row.expected.position);assert.deepEqual(common.direction,row.expected.direction);
 }
});

test('queued admission uses original source support, spawn and attachment by default and counts only admitted actors',()=>{
 for(const attached of [false,true]){
  const state={activeCount:0,limit2ac:5,limit2b0:5,entries:[{count:0,ids:[]}]},common={...initial(),entryIndex:0,queueIdentity:-1},actor={flags:0,target44:42},calls=[];
  const keyArray=value=>({type:32,flags:16,value:value.map(n=>[n,0,0])});
  const unit={definitionId:77,properties:properties({[0xcffe03d]:keyArray([99]),[0xcfec186]:keyArray([1]),[0xd1a7636]:keyArray([0x5dfe4d8c])})};
  const result=nativeAdmitQueuedCar(state,common,2,4,{
   prepareActor(){},retireOverBudget(){throw Error('Unexpected retirement');},resolveSourceAttachment(){},
   unitForIndex:index=>{assert.equal(index,4);return unit;},sinkForIndex:index=>{assert.equal(index,3);return {identity:99};},
   transactionUnitIndex:(id,offset)=>{assert.deepEqual([id,offset],[2,16]);return -1;},
   visualUnitForIndex(){throw Error('Invalid source must skip visual lookup');},consumeSpawnPose(){throw Error('No spawn point');},
   getBaseActor:()=>actor,attachUnitGeometry:(kind,source,id,index,sink,arg4,setTarget,base)=>{assert.equal(source,unit);assert.equal(base,actor);assert.deepEqual([id,index,sink,arg4,setTarget],[2,4,3,1,true]);calls.push('attach');return attached;},
   commitAttachedPose:(base,id,arg4,kind)=>{assert.equal(base.target44,-1);assert.deepEqual([id,arg4,kind],[2,1,0x5dfe4d8c]);calls.push('commit');},
   fallbackAdmission:(id,spawn)=>{assert.deepEqual([id,spawn],[2,false]);calls.push('fallback');return false;},
   getActor:()=>actor,queueRecords(){throw Error('Source attachment must not query ordinary road queue');},commitEntryPose(){throw Error('No road pose');},requestRemoval:id=>{assert.equal(id,2);calls.push('remove');},
  });
  assert.equal(result.admitted,attached);assert.equal(state.activeCount,Number(attached));assert.equal(state.entries[0].count,Number(attached));assert.deepEqual(state.entries[0].ids,attached?[2]:[]);
  assert.deepEqual(calls,attached?['attach','commit']:['attach','fallback','remove']);
 }
});

test('missing geometry and unknown runtime spawn sentinel cannot silently admit or overwrite an actor',()=>{
 assert.throws(()=>nativeCarAttachToSource(initial(),2,4,-1,1,true,true,{getBaseActor:()=>({}),unitForIndex:()=>({})}),/unit attachment/);
 const common=initial(),before=structuredClone(common);
 assert.throws(()=>nativeCarPrepareSpawnPose(common,2,{transactionUnitIndex:()=>4,visualUnitForIndex:()=>({}),sinkForIndex:()=>({identity:99}),consumeSpawnPose:()=>({position:[0,0,0],direction:[1,0,0]})}),/sentinel/);
 assert.deepEqual(common,before);
});
