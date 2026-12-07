import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarAttachUnitPath,nativeCarAttachUnitGeometry,nativeCarAddUnitWait,nativeCarRemoveUnitWait} from '../src/car-unit-attachment.js';
import {nativeCarAttachToSource} from '../src/car-source-attachment.js';
import {nativeAdmitQueuedCar} from '../src/car-road-admission.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-unit-attachment.json',import.meta.url)));
const properties=values=>values===undefined||values===null?null:{get:key=>values[key]??null};
function setup(input,geometry=false){
 const calls=[],graph=structuredClone(fixture.graph),source={pathRows:Array.from({length:input.initialRows??3},(_,path)=>({queues:[0,1].map(direction=>structuredClone(input.queues?.[path*2+direction]??[])),ownerType:(input.ownerTypes??[-1,7,-1])[path]})),waiting:[...(input.waiting??[])]};
 const actor={flags:input.flags??0x2c000000,sourceDefinition48:77,sourceReference:[4,123],sourceInstance54:9,sourceWaitPath9c:19,connectionType1cc:21,laneBias:.25,laneBytes:[5,6,7],curve:Array.from({length:4},()=>[-42,-42,-42]),backupEntry60:-1,field16c:Math.fround(input.extent??4.135371),field170:Math.fround(-1.770421)};
 const common={queueIdentity:99,position:[9,8,7],entryIndex:5};
 const sourceStates=new Map([[4,source]]);if(geometry){const get=sourceStates.get.bind(sourceStates);sourceStates.get=index=>{calls.push(['source',index]);return get(index);};}
 const state={defaultConnectionType:input.defaultType??3,identity30:input.identity30??0x54abdf8c,roadRandom:{word:input.seed??1},roadStyles:Array.from({length:5},()=>({laneCount:input.laneCount??3})),sourceStates,waitingUpdates:[]};
 const kind={value:0x5dfe4d8c},unit={definitionId:77,instance2ac:9,properties:properties(input.properties)},scene={graph,pathSamples:Array.from({length:3},()=>Array.from({length:10},(_,i)=>(i+1)*12))};
 const providers={
  unitReference:index=>{calls.push(['reference',index]);return [4,123];},
  resolveUnitScene:(reference,definition,instance)=>{calls.push(['scene',reference,definition,instance]);return input.sceneExists===false?null:scene;},
  sinkForIndex:index=>{calls.push(['sink',index]);return {identity:99};},
  connectionTypeForKey:key=>{calls.push(['connection',key]);return {[11]:4,[22]:-1,[33]:3,[0x664fd4bd]:input.specialType??4}[key];},
  getActor:id=>{calls.push(['actor',id]);const other=input.actors[id];assert.ok(other);return {field170:other.field170,laneBytes:[0,0,other.laneByte]};},
  getCommon:id=>{assert.equal(id,2);return common;},
 };
 if(input.stubPath)providers.attachUnitPath=(connection,g,id,s,a,mode,prepare)=>{assert.equal(g,graph);assert.equal(id,2);assert.equal(s,source);assert.equal(a,actor);calls.push(['path',connection,mode,prepare]);return connection===state.defaultConnectionType?(input.defaultWorks??true):(input.customWorks??true);};
 const snapshot=result=>({result,calls,kind:kind.value,randomWord:state.roadRandom.word,
  actor:Object.fromEntries(['flags','sourceDefinition48','sourceReference','sourceInstance54','sourceWaitPath9c','connectionType1cc','laneBias','laneBytes','curve'].map(key=>[key,actor[key]])),
  common:{queueIdentity:common.queueIdentity,position:common.position},source,waitingUpdates:state.waitingUpdates});
 return {state,source,actor,common,kind,unit,graph,providers,calls,snapshot};
}
test('259 full original private-path executions retain queue, blocker, direction, curve, wait and failure effects',()=>{
 assert.equal(fixture.pathCases.length,259);assert.equal(fixture.waitingZ.value,-100000);
 for(const [index,row]of fixture.pathCases.entries()){
  const s=setup(row.input),before=structuredClone(s.graph);
  const result=nativeCarAttachUnitPath(s.state,row.input.connectionType,s.graph,2,s.source,s.actor,row.input.mode,row.input.prepare,s.providers);
  assert.deepEqual(s.snapshot(result),row.expected,`original path ${index}`);assert.deepEqual(s.graph,before);
 }
});
test('296 full original source geometry executions preserve typed-array gating, kind exclusions and immediate fallback',()=>{
 assert.equal(fixture.geometryCases.length,296);
 for(const [index,row]of fixture.geometryCases.entries()){
  const s=setup(row.input,true),result=nativeCarAttachUnitGeometry(s.state,s.kind,s.unit,2,4,3,row.input.mode,row.input.prepare,s.actor,s.providers);
  assert.deepEqual(s.snapshot(result),row.expected,`original geometry ${index}`);
 }
});
test('eight un-intercepted original source/path/queue compositions match admitted, waiting and absent scenes',()=>{
 assert.equal(fixture.composedCases.length,8);
 assert.ok(fixture.composedCases.some(row=>row.expected.waitingUpdates.length),'the composed original scenarios include an occupied entrance');
 for(const [index,row]of fixture.composedCases.entries()){
  const s=setup(row.input,true),result=nativeCarAttachUnitGeometry(s.state,s.kind,s.unit,2,4,3,row.input.mode,row.input.prepare,s.actor,s.providers);
  assert.deepEqual(s.snapshot(result),row.expected,`original composition ${index}`);
 }
});
test('default queued admission owns waiting and admitted entrance actors without counting a blocked car',()=>{
 for(const row of fixture.composedCases.filter(row=>row.input.sceneExists&&row.input.mode===1)){
  const s=setup(row.input),state={activeCount:0,limit2ac:10,limit2b0:10,entries:[{count:0,ids:[]}]};
  s.common.sinkIndex=3;s.common.entryIndex=0;s.actor.flags=0;
  Object.assign(s.providers,{unitPathState:s.state,prepareActor(){},retireOverBudget(){throw Error('No over-budget retirement');},resolveSourceAttachment(){},unitForIndex:()=>s.unit,getBaseActor:()=>s.actor,getActor:id=>{if(id===2)return s.actor;throw Error('Unexpected ordinary-road actor query');},transactionUnitIndex:()=>-1,visualUnitForIndex(){throw Error('No spawn unit');},consumeSpawnPose(){throw Error('No optional spawn point');},commitAttachedPose(){},fallbackAdmission(){throw Error('Original unit entrance is available');},queueRecords(){throw Error('Not an ordinary road');},commitEntryPose(){throw Error('Not an alternate road entry');},requestRemoval(){throw Error('Admitted entrance actor must remain owned');}});
  // The original occupied record's actor still comes from this source pool.
  s.providers.getActor=id=>id===2?s.actor:{field170:-4,laneBytes:[0,0,2]};
  const result=nativeAdmitQueuedCar(state,s.common,2,4,s.providers);
  assert.equal(result.admitted,true);const counted=row.expected.waitingUpdates.length===0;
  assert.equal(state.activeCount,Number(counted));assert.equal(state.entries[0].count,Number(counted));assert.deepEqual(state.entries[0].ids,counted?[2]:[]);
  assert.deepEqual(s.source.waiting,counted?[]:[2]);assert.equal(s.source.pathRows[2].queues[1].filter(record=>record[4]===2).length,Number(counted));
 }
});
test('queued source attachment uses recovered unit geometry by default and commits only after the target',()=>{
 for(const row of fixture.composedCases){
  const s=setup(row.input,true);s.providers.unitPathState=s.state;s.providers.getBaseActor=()=>s.actor;s.providers.unitForIndex=()=>s.unit;
  let commits=0;s.providers.commitAttachedPose=(actor,id,mode,kind)=>{assert.equal(actor,s.actor);assert.equal(actor.target44,-1);assert.equal(id,2);assert.equal(mode,row.input.mode);assert.equal(kind,0x5dfe4d8c);commits++;};
  const result=nativeCarAttachToSource({...s.common,sinkIndex:3},2,4,-1,row.input.mode,true,true,s.providers);
  assert.equal(result,row.expected.result);assert.equal(commits,Number(result));
  assert.deepEqual(s.snapshot(result),row.expected);
 }
});
test('waiting is idempotent, removes only the first owned entry and leaves absent entries untouched',()=>{
 const state={waitingUpdates:[]},source={waiting:[8]},actor={flags:0},common={position:[9,8,7]};
 nativeCarAddUnitWait(state,source,actor,common,2);assert.deepEqual(source.waiting,[8,2]);assert.deepEqual(common.position,[0,0,-100000]);assert.equal(actor.flags,0x04000000);
 common.position=[1,2,3];actor.flags=0;nativeCarAddUnitWait(state,source,actor,common,2);assert.deepEqual(common.position,[1,2,3]);assert.equal(actor.flags,0);assert.deepEqual(state.waitingUpdates,[2]);
 source.waiting.push(2);actor.flags=0xffffffff;nativeCarRemoveUnitWait(source,actor,2);assert.deepEqual(source.waiting,[8,2]);assert.equal(actor.flags,0xfbffffff);
 const before=structuredClone(source);nativeCarRemoveUnitWait(source,actor,7);assert.deepEqual(source,before);
});
