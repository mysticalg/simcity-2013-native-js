import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleSelectRoute}from'../src/vehicle-route-selection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-route-selection.json',import.meta.url)));
function execute(input){
 const events=[],randomState={word:input.seed},before=structuredClone(input);
 const result=nativeVehicleSelectRoute({randomState,
  query(path,direction){events.push({method:'query',path,direction});return input.queries[`${path}:${direction}`]??[];},
  pathStateByte(path){return input.pathStates[path];},continuationCount(path,side){return input.continuationCounts[side][path];},pathNodeAt(path,side){return input.nodes[path][side];},
  hasNodeRecord(node){events.push({method:'hasNodeRecord',node});return input.hasNodeRecord;},
  nodePathPredicate(node,path){events.push({method:'nodePathPredicate',node,path});return input.nodePathPredicate;},
  isSpecialPath(path){events.push({method:'isSpecialPath',path});return input.isSpecialPath;}
 },input.request);assert.deepEqual(input,before,'candidate vectors and caller request remain unmodified');return {result,randomWord:randomState.word,events};
}
test('complete route selection matches 640 original runs including actual native random routines',()=>{assert.equal(source.routine,'0089c110');assert.equal(source.cases.length,640);assert.deepEqual(source.providerBoundaries,['virtual:001c','006c79b0','006c79e0','006cb190']);for(const[key,value]of Object.entries(source.coverage))assert.ok(value>0,`original ${key} branch covered`);for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original route selection ${index}`);});
test('zero and single choices preserve control state without consuming random state',()=>{for(const row of source.cases.filter(row=>row.input.queries[`${row.input.request.path}:${row.input.request.direction}`].length<2)){const result=execute(row.input);assert.equal(result.result.controlBit,row.input.request.controlBit);assert.equal(result.randomWord,row.input.seed);assert.equal(result.events.length,1);}});
test('two-choice topology fast path can select a noncurrent path before applying cost penalties',()=>{const row=source.cases.find(row=>row.expected.events.length===2&&row.expected.events[1].method==='hasNodeRecord'&&!row.input.hasNodeRecord&&row.expected.randomWord===row.input.seed);assert.ok(row);assert.deepEqual(execute(row.input),row.expected);});
test('the selector requires graph/query providers rather than silently routing a partial graph',()=>{assert.throws(()=>nativeVehicleSelectRoute({},source.cases[0].input.request),/providers required/);});
