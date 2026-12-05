import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleExtendCache}from'../src/vehicle-cache-extension.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-cache-extension.json',import.meta.url)));
function execute(input){
 const state=structuredClone(input.state),cursor={...input.cursor},events=[];let selected=0,classified=0;
 nativeVehicleExtendCache(state,cursor,input.index,'context',input.record,{
  handler:input.handler,
  getPathProperties(path){events.push({method:'getPathProperties',path});return input.property.properties?'properties':null;},
  getProperty(properties,key){assert.equal(properties,'properties');events.push({method:'getProperty',key});return input.property.present?{type:input.property.type,value:input.property.value}:null;},
  pathNodeAt(path,side){return input.nodes[path][side];},
  selectRoute(context,request){assert.equal(context,'context');events.push({method:'selectRoute',request});return input.selections[selected++];},
  classifyPath(node,previousPath,path){events.push({method:'classifyPath',node,previousPath,path});return input.classifications[classified++];},
  enterPath(state,agentId,parameter,path,direction){events.push({method:'enterPath',agentId,parameter,path,direction});if(input.entryMutation){state.controlByte=input.entryMutation.controlByte;state.rows[input.index][1]=input.entryMutation.classification;}},
  requiresCurveTransition(path){events.push({method:'requiresCurveTransition',path});return input.requiresCurveTransition;},
  transitionByte(node,previousPath,path){events.push({method:'transitionByte',node,previousPath,path});return input.transitionByte;}
 });return {state,cursor,events};
}
test('complete cache-extension control matches 320 original executions with explicit route and entry producers',()=>{assert.equal(source.routine,'007289f0');assert.equal(source.cases.length,320);assert.ok(source.providerBoundaries.includes('0089c110'));for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original cache extension ${index}`);});
test('the original retry clears the ordinary control bit even when the selector returns a set bit',()=>{const row=source.cases.find(row=>row.input.handler===0x54abdf8c&&row.expected.events.filter(e=>e.method==='selectRoute').length===2&&(row.input.selections[1].controlBit&1));assert.ok(row);const result=execute(row.input);assert.equal(result.state.controlByte&1,0);assert.equal(result.events.filter(e=>e.method==='enterPath').length,1);});
test('terminal initial selection preserves input path, direction and continuation byte',()=>{const row=source.cases.find(row=>row.input.selections[0].encoded===-1);assert.ok(row);const result=execute(row.input);assert.deepEqual(result.cursor,{...row.input.cursor,encoded:-1});assert.deepEqual(result.state.rows[row.input.index],[-1,3,0]);});
test('a terminal retry still performs native classification and transition metadata updates',()=>{const row=source.cases.find(row=>row.expected.events.filter(e=>e.method==='selectRoute').length===2&&row.input.selections[1].encoded===-1);assert.ok(row);const result=execute(row.input);assert.equal(result.cursor.path,-1);assert.equal(result.cursor.direction,1);assert.equal(result.events.at(-1).method,'transitionByte');assert.equal(result.events.filter(e=>e.method==='classifyPath').length,2);});
test('missing original providers fail before mutation',()=>{const input=structuredClone(source.cases[0].input),before=structuredClone(input);assert.throws(()=>nativeVehicleExtendCache(input.state,input.cursor,input.index,'context',input.record,{handler:input.handler}),/providers required/);assert.deepEqual(input,before);});
