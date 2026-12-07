import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarCommitAttachedPose} from '../src/car-unit-pose.js';
import {nativeCarAttachToSource} from '../src/car-source-attachment.js';
import {nativeUnitPathProperties,nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const fixture=json('./fixtures/native-car-unit-pose.json');
test('1168 complete original unit-attached pose executions match exact scale, rotation, lane, direction and waiting effects',()=>{
 assert.equal(fixture.cases.length,1168);assert.equal(fixture.alternateHandlerZ.value,12);
 for(const [index,row]of fixture.cases.entries()){
  const input=row.input,calls=[],actor={flags:input.flags,curve:input.curve,sourceReference:[4,123],connectionType1cc:2,laneBias:.25},common={position:[9,8,7],direction:[6,5,4]};
  nativeCarCommitAttachedPose({identity30:input.identity30,leftHandTraffic:input.leftHandTraffic,roadStyles:[null,null,{laneCount:input.laneCount,width:input.width,offset:input.offset}]},actor,common,2,input.mode,input.kind,{unitForReference:reference=>{calls.push(['unit',reference]);return {frame:input.frame};}});
  assert.deepEqual({calls,laneBias:actor.laneBias,...common},row.expected,`original attached pose ${index}`);
 }
});
test('default source admission builds the real home driveway, enters its queue and commits a world pose through its native unit frame',()=>{
 const source=json('../assets/traffic/unit-paths.json'),asset=source.assets['2c59d37e-e5bc6ecd'];
 const keys=Object.keys(source.pathDefinitions),registry=new Map(keys.map((key,index)=>[parseInt(key,16),index])),typeFor=identity=>registry.get(identity)??-1;
 const properties=nativeUnitPathProperties(source,asset.visualResource),scene=nativeBuildUnitPathGraph(properties,0xf44f784a,typeFor);
 const carType=typeFor(0x03106c2e);assert.ok(carType>=0);assert.equal(scene.status,0);
 const actor={flags:0,sourceReference:[4,123],connectionType1cc:-1,laneBytes:[0,0,0],laneBias:.25,field16c:Math.fround(4.135371),field170:Math.fround(-1.770421),backupEntry60:-1};
 const common={sinkIndex:0,queueIdentity:-1,entryIndex:0,position:[9,8,7],direction:[6,5,4]};
 const state={identity30:0x54abdf8c,defaultConnectionType:carType,leftHandTraffic:false,roadRandom:{word:7},roadStyles:keys.map(()=>({laneCount:0,width:0,offset:0})),sourceStates:new Map(),waitingUpdates:[]};
 const definition=source.pathDefinitions['03106c2e'].properties;
 state.roadStyles[carType]={laneCount:definition['0bd81a2e'].value[0],width:definition['0bd81a2f'].value[0],offset:definition['0bd81a31'].value[0]};
 // Runtime definition ordinal is distinct from the asset's hashed resource ID.
 const unit={definitionId:77,instance2ac:9,properties,frame:{flags:2,scale:1,position:[100,-200,5],axes:[0,1,0,-1,0,0,0,0,1]}};
 const result=nativeCarAttachToSource(common,2,4,-1,1,true,true,{unitPathState:state,getBaseActor:()=>actor,unitForIndex:()=>unit,unitReference:()=>[4,123],resolveUnitScene:()=>scene,sinkForIndex:()=>({identity:0x1bb6f93b}),connectionTypeForKey:typeFor,getActor(){throw Error('Empty original entrance queue');},getCommon:()=>common,unitForReference:reference=>{assert.deepEqual(reference,[4,123]);return unit;}});
 assert.equal(result,true);assert.equal(actor.target44,-1);assert.equal(actor.connectionType1cc,carType);
 assert.equal(common.queueIdentity,1);assert.equal(state.sourceStates.get(4).pathRows[0].queues[1][0][4],2);
 assert.deepEqual(state.sourceStates.get(4).waiting,[]);assert.equal(actor.flags&0x04000000,0);
 assert.ok(common.position[0]>77&&common.position[0]<79);assert.ok(common.position[1]>-215&&common.position[1]<-213);assert.equal(common.position[2],5);
 assert.ok(common.direction[0]>11&&common.direction[0]<12);assert.ok(common.direction[1]>0&&common.direction[1]<1);
});
test('waiting pose commit requires no scene/frame lookup and preserves the hidden pose',()=>{
 const common={position:[0,0,-100000],direction:[0,0,1]},before=structuredClone(common);
 nativeCarCommitAttachedPose(undefined,{flags:0x04000000},common,2,1,0x5dfe4d8c,undefined);assert.deepEqual(common,before);
 assert.throws(()=>nativeCarCommitAttachedPose({identity30:0x54abdf8c,leftHandTraffic:false},{flags:0},common,2,1,0x5dfe4d8c,{}),/unit resolver/);
});
