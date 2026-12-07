import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarUnitQueueObstruction} from '../src/unit-queue-obstruction.js';
import {nativePlanCarUnitQueue} from '../src/unit-queue-planning.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-queue-planning.json',import.meta.url)));

test('private obstruction matches 384 full original executions with actual blocker, lane and authored-continuation bodies',()=>{
 assert.equal(fixture.obstructionRoutine,'0072d830');assert.equal(fixture.obstructionCases.length,384);
 for(const [index,row]of fixture.obstructionCases.entries()){
  const input=row.input,source={pathRows:input.graph.paths.map((path,i)=>({queues:[input.queues[String(i*2)],input.queues[String(i*2+1)]]}))},record={agentId:7,previousParameter:input.parameter};
  const result=nativeCarUnitQueueObstruction({distance2a4:input.distance2a4},structuredClone(input.actor),record,source,{graph:input.graph,pathSamples:input.pathSamples},input.path,input.direction,{getActor:id=>{const other=input.others[id];assert.ok(other);return {field170:other.field170,laneBytes:[0,0,other.laneByte]};}});
  assert.equal(result,row.expected,`original obstruction ${index}`);
 }
});

test('complete unit planner matches 384 original control/arithmetic executions with real exit-distance evaluation',()=>{
 assert.equal(fixture.planningRoutine,'0072f5f0');assert.equal(fixture.planningCases.length,384);
 for(const [index,row]of fixture.planningCases.entries()){
  const input=row.input,calls=[],actor={...structuredClone(input.actor),sourceDefinition48:input.sourceDefinition48,sourceInstance54:input.sourceInstance54},record={agentId:7,previousParameter:input.parameter,nextParameter:input.parameter},common={maxSpeed:input.maxSpeed,sinkIndex:0,position:[11,22,33]},unit={},source={waiting:[],pathRows:[]},state={delta:input.delta,distance2a4:input.distance2a4,waitingUpdates:[]},scene={graph:input.graph,pathSamples:input.pathSamples};
  source.waiting.push=function(...ids){calls.push(['wait',...ids]);return Array.prototype.push.apply(this,ids);};
  nativePlanCarUnitQueue(state,[record],source,unit,input.path,input.direction,{
   prepareRecord(current,path,direction){assert.equal(current,record);calls.push(['prepare',path,direction]);if(input.dropRecord)record.agentId=-1;},
   getActor(id){calls.push(['actor',id]);return actor;},getCommon:id=>{assert.equal(id,7);return common;},
   resolveUnitSceneForUnit(value,definition,instance){assert.equal(value,unit);calls.push(['scene',definition,instance]);return input.sceneExists?scene:null;},
   unitObstruction(car,current,s,sc,path,direction){assert.equal(car,actor);assert.equal(current,record);assert.equal(s,source);assert.equal(sc,scene);calls.push(['obstruction',path,direction]);return input.obstruction;},
   attemptArrival(car,value,id){assert.equal(car,actor);assert.equal(value,common);calls.push(['arrival',id]);return input.arrival;},requestRemoval:id=>calls.push(['remove',id]),
   transactionUnitIndex(id,offset){calls.push(['unitIndex',id,offset]);return input.unitIndex;},visualUnitForIndex(id){calls.push(['visualUnit',id]);return input.visualExists?unit:null;},sinkForIndex(index){calls.push(['sink',index]);return {identity:0x1bb6f93b};},consumeSpawnPose(value,sink){assert.equal(value,unit);calls.push(['consume',sink]);return input.spawnConsumed?{position:[0,0,0],direction:[1,0,0]}:null;},
   buildUnitSpawnCurve(current,path,direction){assert.equal(current,record);calls.push(['curve',path,direction]);return input.curveWorks;},
  });
  assert.deepEqual({calls,flags:actor.flags,currentSpeed:actor.currentSpeed,targetSpeed:actor.targetSpeed,speedChange:actor.speedChange,stopDistance174:actor.stopDistance174,agentId:record.agentId,parameters:[record.previousParameter,record.nextParameter],position:common.position,waiting:[...source.waiting]},row.expected,`original unit planning ${index}`);
  assert.deepEqual(state.waitingUpdates,row.expected.waiting);
 }
});

test('unimplemented public-road continuation refuses explicitly instead of claiming clear space',()=>{
 const row=fixture.obstructionCases.find(row=>row.input.graph.paths.length===1),input=structuredClone(row.input);input.actor.flags|=1<<11;input.actor.field164=1000;input.actor.laneBytes=[0,0,0];
 assert.throws(()=>nativeCarUnitQueueObstruction({distance2a4:3},input.actor,{agentId:7,previousParameter:.5},{pathRows:[{queues:[[],[]]}]},{graph:input.graph,pathSamples:input.pathSamples},0,1,{getActor(){throw Error('Empty queue');}}),/public-road continuation/);
});
