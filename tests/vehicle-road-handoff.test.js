import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleRoadHandoff}from'../src/vehicle-road-handoff.js';import{nativeVehicleLaneChoice}from'../src/vehicle-lane-choice.js';import{nativeVehicleQueueInsertion}from'../src/vehicle-queue-insert.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-road-handoff.json',import.meta.url)));
function words(record){const bytes=new DataView(new ArrayBuffer(20));for(const[i,key]of ['previousParameter','nextParameter','previousLane','nextLane'].entries())bytes.setFloat32(i*4,record[key],true);bytes.setUint32(16,record.agentId,true);return Array.from({length:5},(_,i)=>bytes.getUint32(i*4,true));}
function execute(input){
 const state=structuredClone(input.state),records=structuredClone(input.records),events=[];
 const context={
  sampleTable(path){assert.equal(path,1);return input.samples;},
  releaseCurve(){events.push({method:'releaseCurve'});},
  chooseLane(agent){return nativeVehicleLaneChoice({lane:agent.lane,routeIndex:0,transition:input.transition,current:input.current,next:input.next});},
  shiftRoute(agent,record,path,direction){events.push({method:'shiftRoute',path,direction});},
  advanceFurther(state,path,direction,overflow){events.push({method:'advanceFurther',path,direction,overflow});},
  getCommon(id){assert.equal(id,0);return state.common;},
  exitSpecial(){events.push({method:'exitSpecial'});},
  initRoute(agent,common,record,path,direction,mode){events.push({method:'initRoute',path,direction,mode});},
  enqueue(path,direction,record,agent){
   events.push({method:'enqueue',path,direction});const result=nativeVehicleQueueInsertion({records,record:words(record),flags:agent.flags,storedContext:agent.storedContext,displayContext:state.common.displayContext,pathIndex:path,pathFlags:input.next.flags,contextIndex:input.contextIndex});
   if(result.contextQueries)events.push({method:'sceneQuery'});for(const change of result.sceneChanges)events.push({method:'sceneUpdate',...change});agent.flags=result.flags;agent.storedContext=result.storedContext;state.common.displayContext=result.displayContext;if(result.inserted)records.push(result.record);return result.inserted;
  }
 };
 nativeVehicleRoadHandoff(state,context);return {state,records,events};
}
test('road handoffs match 192 complete original executions with lane choice, curve lookups and queue insertion composed',()=>{
 assert.equal(source.routine,'0072e4e0');assert.equal(source.cases.length,192);assert.deepEqual(source.providerBoundaries,['00720e90','007294b0','007295e0','0072acd0','virtual:014c','0083cba0','00684a30']);
 for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original road handoff ${index}`);
});
test('duplicate destination queue records preserve the original rejection and pending-record effects',()=>{
 const row=source.cases.find(row=>row.input.records.length&&row.expected.events.some(e=>e.method==='enqueue'));
 assert.ok(row);const result=execute(row.input);assert.equal(result.state.outputs.removeOld,false);assert.equal(result.state.outputs.queueIdentity,99);assert.deepEqual(result.records,row.input.records);assert.equal(result.state.record.nextParameter,result.state.outputs.nextParameter);assert.ok(!result.events.some(e=>e.method==='sceneQuery'));
});
test('additional overflow takes the original shift/further branch before enqueue and clears the original flags afterward',()=>{
 const row=source.cases.find(row=>row.expected.events.some(e=>e.method==='advanceFurther'));assert.ok(row);const result=execute(row.input);assert.ok(!result.events.some(e=>e.method==='enqueue'));assert.equal(result.state.outputs.removeOld,false);assert.equal(result.state.agent.flags&0x01020400,0);assert.deepEqual(result.events.slice(-2).map(e=>e.method),['shiftRoute','advanceFurther']);
});
test('missing original adapters fail before altering a caller-owned handoff state',()=>{
 const state=structuredClone(source.cases[0].input.state),before=structuredClone(state);assert.throws(()=>nativeVehicleRoadHandoff(state,{}),/adapters required/);assert.deepEqual(state,before);
});
