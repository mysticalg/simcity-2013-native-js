import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleRoadHandoff}from'../src/vehicle-road-handoff.js';import{nativeVehicleAdvanceFurther}from'../src/vehicle-advance-further.js';import{nativeVehicleLaneChoice}from'../src/vehicle-lane-choice.js';import{nativeVehicleQueueInsertion}from'../src/vehicle-queue-insert.js';import{nativeVehicleShiftRouteCache}from'../src/vehicle-route-cache.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-cache-handoff.json',import.meta.url)));
function words(record){const bytes=new DataView(new ArrayBuffer(20));for(const[i,key]of ['previousParameter','nextParameter','previousLane','nextLane'].entries())bytes.setFloat32(i*4,record[key],true);bytes.setUint32(16,record.agentId,true);return Array.from({length:5},(_,i)=>bytes.getUint32(i*4,true));}
function execute(input){
 const state=structuredClone(input.state),queues=structuredClone(input.queues),events=[],paths=new Map([[1,{...input.next,samples:input.samples}],...input.following.map(d=>[d.path,d])]);
 const context={
  sampleTable(path){assert.ok(paths.has(path));return paths.get(path).samples;},
  releaseCurve(){events.push({method:'releaseCurve'});},
  chooseLane(agent){return nativeVehicleLaneChoice({lane:agent.lane,routeIndex:0,transition:agent.routeRows[1][2],current:input.current,next:input.next});},
  shiftRoute(agent,record,path,direction){
   events.push({method:'shiftRoute',path,direction});const cache={rows:agent.routeRows,planIdentity:state.common.planIdentity};
   nativeVehicleShiftRouteCache(cache,path,direction,{
    getRouteContext(identity,mode){events.push({method:'getRouteContext',identity,mode});return 'route-context';},
    isActivePath(path){return path>=0&&path<4;},
    extendCache(cache,cursor,index,routeContext){assert.equal(routeContext,'route-context');events.push({method:'extendCache',index,cursor:{...cursor}});cache.rows[index]=[-1,3,0];cursor.encoded=-1;cursor.path=-1;cursor.direction=1;},
    initRoute(cache,path,direction,mode){events.push({method:'initRoute',path,direction,mode});}
   });
   agent.routeRows=cache.rows;agent.cachedRoute=cache.rows.map(row=>row[0]);agent.cachedPath=agent.cachedRoute[1];
  },
  advanceFurther(state,path,direction,overflow){events.push({method:'advanceFurther',path,direction,overflow});nativeVehicleAdvanceFurther(state,path,direction,overflow,context);},
  getCommon(id){assert.equal(id,0);return state.common;},
  exitSpecial(){events.push({method:'exitSpecial'});},
  initRoute(agent,common,record,path,direction,mode){events.push({method:'initRoute',path,direction,mode});},
  routePathAt(agent,id,index){assert.equal(id,0);assert.ok(index<12,'A longer route requires its real extension provider');return agent.cachedRoute[index];},
  pathLength(path){return paths.get(path).length;},
  requiresCurveTransition(path){events.push({method:'requiresCurveTransition',path});return paths.get(path).special;},
  curveTransition(state,path,direction,overflow){events.push({method:'curveTransition',path,direction,overflow});},
  enqueue(path,direction,record,agent){
   events.push({method:'enqueue',path,direction});const records=queues[path+':'+direction],result=nativeVehicleQueueInsertion({records,record:words(record),flags:agent.flags,storedContext:agent.storedContext,displayContext:state.common.displayContext,pathIndex:path,pathFlags:paths.get(path).flags,contextIndex:input.contextIndex});
   if(result.contextQueries)events.push({method:'sceneQuery'});for(const change of result.sceneChanges)events.push({method:'sceneUpdate',...change});agent.flags=result.flags;agent.storedContext=result.storedContext;state.common.displayContext=result.displayContext;if(result.inserted)records.push(result.record);return result.inserted;
  }
 };
 nativeVehicleRoadHandoff(state,context);return {state,queues,events};
}
test('192 original handoffs compose actual route-cache updates with further traversal and queue insertion',()=>{
 assert.equal(source.routine,'0072e4e0');assert.equal(source.cases.length,192);assert.ok(!source.providerBoundaries.includes('007295e0'));assert.ok(source.providerBoundaries.includes('007289f0'));assert.ok(source.providerBoundaries.includes('virtual:00f4'));
 for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original cache-composed handoff ${index}`);
});
test('a handoff advances the authoritative path words and bytes before later cached-path traversal',()=>{
 const row=source.cases.find(row=>row.expected.events.some(e=>e.method==='advanceFurther')&&row.expected.events.some(e=>e.method==='enqueue'&&e.path>=2));assert.ok(row);const result=execute(row.input);
 assert.ok(result.events.some(e=>e.method==='getRouteContext'));assert.ok(result.events.some(e=>e.method==='extendCache'));assert.notDeepEqual(result.state.agent.routeRows,row.input.state.agent.routeRows);
 assert.deepEqual(result.state.agent.cachedRoute,result.state.agent.routeRows.map(row=>row[0]));assert.equal(result.state.agent.cachedPath,result.state.agent.cachedRoute[1]);
});
test('terminal route-extension results stay explicit negative markers rather than stale next-road identities',()=>{
 const row=source.cases.find(row=>row.expected.state.agent.cachedPath===-1&&row.expected.state.outputs.removeOld);assert.ok(row);const result=execute(row.input);assert.equal(result.state.agent.routeRows[1][0],-1);assert.equal(result.state.agent.cachedPath,-1);assert.equal(result.state.agent.cachedRoute[0]>>1,result.state.outputs.queueIdentity>>1);
});
