import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleShiftRouteCache}from'../src/vehicle-route-cache.js';import{nativeVehicleExtendCache}from'../src/vehicle-cache-extension.js';import{nativeVehicleSelectRoute}from'../src/vehicle-route-selection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-selected-refill.json',import.meta.url)));
function execute(input){
 const state=structuredClone(input.state),events=[],randomState={word:input.seed};let classified=0;
 const requiresCurveTransition=path=>{events.push({method:'requiresCurveTransition',path});return input.requiresCurveTransition;};
 const selector={randomState,
  query(path,direction){events.push({method:'query',path,direction});return input.queries[`${path}:${direction}`]??[];},
  pathStateByte(path){return input.pathStates[path];},continuationCount(path,side){return input.continuationCounts[side][path];},pathNodeAt(path,side){return input.nodes[path][side];},
  hasNodeRecord(node){events.push({method:'hasNodeRecord',node});return input.hasNodeRecord;},
  nodePathPredicate(node,path){events.push({method:'nodePathPredicate',node,path});return input.nodePathPredicate;},isSpecialPath:requiresCurveTransition
 };
 const extension={handler:input.handler,
  getPathProperties(path){events.push({method:'getPathProperties',path});return input.property.properties?'properties':null;},
  getProperty(properties,key){assert.equal(properties,'properties');events.push({method:'getProperty',key});return input.property.present?{type:input.property.type,value:input.property.value}:null;},pathNodeAt:selector.pathNodeAt,
  selectRoute(context,request){assert.equal(context,'context');return nativeVehicleSelectRoute(selector,request);},
  classifyPath(node,previousPath,path){events.push({method:'classifyPath',node,previousPath,path});return input.classifications[classified++];},
  enterPath(state,agentId,parameter,path,direction){events.push({method:'enterPath',agentId,parameter,path,direction});},requiresCurveTransition,
  transitionByte(node,previousPath,path){events.push({method:'transitionByte',node,previousPath,path});return input.transitionByte;}
 };
 nativeVehicleShiftRouteCache(state,input.path,input.direction,{
  getRouteContext(identity,mode){events.push({method:'getRouteContext',identity,mode});return 'context';},
  isActivePath(path){return path>=0&&path<input.activeSlots.length&&!(input.activeSlots[path]&1);},
  extendCache(state,cursor,index,context){nativeVehicleExtendCache(state,cursor,index,context,input.record,extension);},
  initRoute(state,path,direction,mode){events.push({method:'initRoute',path,direction,mode});}
 });return {state,events,randomWord:randomState.word};
}
test('192 original refills compose actual shifting, extension, route selection and shared random state',()=>{assert.equal(source.selectorRoutine,'0089c110');assert.ok(!source.providerBoundaries.includes(source.extensionRoutine));assert.ok(!source.providerBoundaries.includes(source.selectorRoutine));assert.equal(source.cases.length,192);for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original selected refill ${index}`);});
test('cache refill consumes the same persistent random word across multiple native selections',()=>{const row=source.cases.find(row=>row.expected.randomWord!==row.input.seed&&row.expected.events.filter(e=>e.method==='query').length>=4);assert.ok(row);assert.deepEqual(execute(row.input),row.expected);});
