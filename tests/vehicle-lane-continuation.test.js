import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleRoadHandoff}from'../src/vehicle-road-handoff.js';import{nativeVehicleAdvanceFurther}from'../src/vehicle-advance-further.js';import{nativeVehicleLaneChoice}from'../src/vehicle-lane-choice.js';import{nativeVehicleQueueInsertion}from'../src/vehicle-queue-insert.js';
import {nativeVehicleStepRoadRecord} from '../src/vehicle-road-record-step.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-lane-continuation.json',import.meta.url)));
function words(record){const bytes=new DataView(new ArrayBuffer(20));for(const[i,key]of ['previousParameter','nextParameter','previousLane','nextLane'].entries())bytes.setFloat32(i*4,record[key],true);bytes.setUint32(16,record.agentId,true);return Array.from({length:5},(_,i)=>bytes.getUint32(i*4,true));}
function execute(input){
 const state=structuredClone(input.state),queues=structuredClone(input.queues),events=[],paths=new Map([[1,{...input.next,samples:input.samples,length:input.samples[9],special:false}],...input.following.map(d=>[d.path,d])]);
 const context={
  sampleTable(path){assert.ok(paths.has(path));return paths.get(path).samples;},
  releaseCurve(){events.push({method:'releaseCurve'});},
  chooseLane(agent){return nativeVehicleLaneChoice({lane:agent.lane,routeIndex:0,transition:input.transition,current:input.current,next:input.next});},
  shiftRoute(agent,record,path,direction){events.push({method:'shiftRoute',path,direction});},
  advanceFurther(state,path,direction,overflow){events.push({method:'advanceFurther',path,direction,overflow});nativeVehicleAdvanceFurther(state,path,direction,overflow,context);},
  getCommon(id){assert.equal(id,0);return state.common;},
  exitSpecial(){events.push({method:'exitSpecial'});},
  initRoute(agent,common,record,path,direction,mode){events.push({method:'initRoute',path,direction,mode});},
  routePathAt(agent,id,index){assert.equal(id,0);assert.ok(index<12,'A longer route requires its real extension provider');return agent.cachedRoute[index];},
  pathLength(path){return path===0?0:paths.get(path).length;},
  requiresCurveTransition(path){events.push({method:'requiresCurveTransition',path});return paths.get(path).special;},
  curveTransition(state,path,direction,overflow){events.push({method:'curveTransition',path,direction,overflow});},
  enqueue(path,direction,record,agent){
   events.push({method:'enqueue',path,direction});const records=queues[path+':'+direction],result=nativeVehicleQueueInsertion({records,record:words(record),flags:agent.flags,storedContext:agent.storedContext,displayContext:state.common.displayContext,pathIndex:path,pathFlags:paths.get(path).flags,contextIndex:input.contextIndex});
   if(result.contextQueries)events.push({method:'sceneQuery'});for(const change of result.sceneChanges)events.push({method:'sceneUpdate',...change});agent.flags=result.flags;agent.storedContext=result.storedContext;state.common.displayContext=result.displayContext;if(result.inserted)records.push(result.record);return result.inserted;
  }
 };
 Object.assign(state.agent,input.motion);Object.assign(state.common,{elapsed:input.motion.elapsed,lifetime:input.motion.lifetime});nativeVehicleStepRoadRecord(state,0,input.motion.direction,input.motion.samples,input.motion.delta,context);return {state,queues,events};
}
test('32 full ordinary lane updates compose multi-road continuation and queue ownership in original order',()=>{
 assert.equal(source.cases.length,32);let transfers=0,rejections=0;
 for(const row of source.cases){
  const actual=execute(row.input),expected=row.expected;
  assert.deepEqual(actual.queues,expected.queues);
  assert.deepEqual(actual.events,expected.events.filter(e=>e.method!=='advanceFurther'));
  assert.deepEqual(actual.state.record,{...expected.state.record,agentId:expected.recordAgentId});
  assert.equal(actual.state.agent.flags,expected.state.agent.flags);
  assert.equal(actual.state.agent.storedContext,expected.state.agent.storedContext);
  assert.equal(actual.state.common.displayContext,expected.state.common.displayContext);
  assert.deepEqual({currentSpeed:actual.state.agent.currentSpeed,elapsed:actual.state.common.elapsed,stopCountdown:actual.state.agent.stopCountdown,stoppedTime:actual.state.agent.stoppedTime},expected.motion);
  if(expected.recordAgentId===-1){transfers++;assert.equal(actual.state.common.queueIdentity,expected.queueIdentity);}else rejections++;
 }
 assert.ok(transfers>0);assert.ok(rejections>0);
});
