import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeUpdateCarUnitWaiting} from '../src/car-unit-waiting.js';
import {nativeCarRemoveUnitWait} from '../src/car-unit-attachment.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-unit-waiting.json',import.meta.url)));
test('waiting owner matches384whole original calls including trim/retirement, real parameter sampling and reattachment order',()=>{
 assert.equal(fixture.cases.length,384);
 for(const[index,row]of fixture.cases.entries()){
  const r=row.input,calls=[],actors=new Map(),commons=new Map(),source={waiting:[...r.waiting],pathRows:[{queues:[[],[]]},{queues:[[],[]]}]},state={sourceStates:new Map([[11,source]]),waitingLimit2b4:r.limit,waitingCount2bc:r.counter},unit={definitionId:77,instance2ac:9};let last=0;
  for(let id=1;id<=8;id++){actors.set(id,{flags:0x04000000,target44:42,sourceDefinition48:5,sourceInstance54:4,sourceReference:[100+id,19],sourceWaitPath9c:r.encoded,laneBytes:[0,0,r.lane],field16c:r.front});commons.set(id,{sinkIndex:id%4});}
  const p={getOrCreateActor:id=>{last=id;calls.push(['actor',id]);return actors.get(id);},retireOverBudget:id=>{calls.push(['retire',id]);return r.retired.includes(id);},unitForReference:ref=>{const id=ref[0]-100;calls.push(['unit',id]);return r.lostUnits.includes(id)?null:unit;},getCommon:id=>commons.get(id),contextForSink:(sink,flag)=>{calls.push(['context',sink,Number(flag)]);return{};},selectUnitWaitingPath:()=>{calls.push(['select',last]);return r.selectedPath;},advanceWaitingDestination:(actor,path,direction,common)=>{calls.push(['advance',last,path,direction]);common.sinkIndex=r.nextSink;},initializeWaitingSink:(actor,common,id)=>calls.push(['sink',id]),resolveUnitScene:(ref,definition,instance)=>{calls.push(['scene',ref[0]-100,definition,instance]);return r.sceneExists?{pathSamples:[r.samples,r.samples]}:null;},waitingPathBlocker:(queue,samples,id,lane,direction,start,end)=>{calls.push(['block',id,lane,direction,start,end]);return r.blocked?{agentId:99}:null;},attachWaitingSource:(id,sourceIndex,target,direction)=>{calls.push(['attach',id,sourceIndex,target,direction,1,1]);if(r.attached){const at=source.waiting.indexOf(id);if(at>=0)source.waiting.splice(at,1);actors.get(id).flags&=0xfbffffff;}return r.attached;},requestRemoval:id=>calls.push(['remove',id])};
  p.removeWaitingSource=(value,actor,id)=>{assert.equal(value,source);calls.push(['unwait',id]);nativeCarRemoveUnitWait(value,actor,id);};
  nativeUpdateCarUnitWaiting(state,11,p);
  const actual={waiting:source.waiting,counter:state.waitingCount2bc,actors:Object.fromEntries([...actors].map(([id,actor])=>[id,{flags:actor.flags,sourceDefinition48:actor.sourceDefinition48,sourceInstance54:actor.sourceInstance54,sinkIndex:commons.get(id).sinkIndex}])),calls};
  assert.deepEqual(actual,row.expected,'native730810 '+index);
 }
});
