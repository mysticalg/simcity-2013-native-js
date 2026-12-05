import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleShiftRouteCache}from'../src/vehicle-route-cache.js';import{nativeVehicleExtendCache}from'../src/vehicle-cache-extension.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-cache-refill.json',import.meta.url)));
function execute(input){
 const state=structuredClone(input.state),events=[];let selected=0,classified=0;
 const extension={
  handler:input.handler,
  getPathProperties(path){events.push({method:'getPathProperties',path});return input.property.properties?'properties':null;},
  getProperty(properties,key){assert.equal(properties,'properties');events.push({method:'getProperty',key});return input.property.present?{type:input.property.type,value:input.property.value}:null;},
  pathNodeAt(path,side){return input.nodes[path][side];},
  selectRoute(context,request){assert.equal(context,'context');events.push({method:'selectRoute',request});return input.selections[selected++];},
  classifyPath(node,previousPath,path){events.push({method:'classifyPath',node,previousPath,path});return input.classifications[classified++];},
  enterPath(state,agentId,parameter,path,direction){events.push({method:'enterPath',agentId,parameter,path,direction});},
  requiresCurveTransition(path){events.push({method:'requiresCurveTransition',path});return input.requiresCurveTransition;},
  transitionByte(node,previousPath,path){events.push({method:'transitionByte',node,previousPath,path});return input.transitionByte;}
 };
 nativeVehicleShiftRouteCache(state,input.path,input.direction,{
  getRouteContext(identity,mode){events.push({method:'getRouteContext',identity,mode});return 'context';},
  isActivePath(path){return path>=0&&path<input.activeSlots.length&&!(input.activeSlots[path]&1);},
  extendCache(state,cursor,index,context){nativeVehicleExtendCache(state,cursor,index,context,input.record,extension);},
  initRoute(state,path,direction,mode){events.push({method:'initRoute',path,direction,mode});}
 });return {state,events};
}
test('192 complete original refills compose actual cache shifting and extension',()=>{assert.equal(source.routine,'007295e0');assert.equal(source.extensionRoutine,'007289f0');assert.equal(source.cases.length,192);assert.ok(!source.providerBoundaries.includes('007289f0'));for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`composed original cache refill ${index}`);});
test('refilling selects multiple future paths while preserving the original context identity',()=>{const row=source.cases.find(row=>row.expected.events.filter(e=>e.method==='selectRoute').length>=3);assert.ok(row);const result=execute(row.input);assert.equal(result.events[0].method,'getRouteContext');assert.equal(result.events[0].identity,row.input.state.planIdentity);assert.deepEqual(result,row.expected);});
