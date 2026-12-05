import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleShiftRouteCache}from'../src/vehicle-route-cache.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-route-cache.json',import.meta.url)));
function execute(input){
 const state=structuredClone(input.state),events=[];
 nativeVehicleShiftRouteCache(state,input.path,input.direction,{
  getRouteContext(identity,mode){events.push({method:'getRouteContext',identity,mode});return 'route-context';},
  isActivePath(path){return path>=0&&path<input.activeSlots.length&&!(input.activeSlots[path]&1);},
  extendCache(state,cursor,index,context){assert.equal(context,'route-context');events.push({method:'extendCache',index,cursor:{...cursor}});const value=input.extensions[index];state.rows[index]=[...value.row];cursor.encoded=value.row[0];cursor.path=cursor.encoded>>1;cursor.direction=cursor.encoded&1;cursor.continuationByte=value.continuationByte;},
  initRoute(state,path,direction,mode){events.push({method:'initRoute',path,direction,mode});}
 });return {state,events};
}
test('complete route-cache control matches 256 original executions with explicit route-production providers',()=>{assert.equal(source.routine,'007295e0');assert.deepEqual(source.providerBoundaries,['virtual:00f4','007289f0','007294b0']);assert.equal(source.cases.length,256);for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original route-cache update ${index}`);});
test('a match only at current row zero does not bypass the original future-row search and reinitialization',()=>{
 const row=source.cases.find(row=>row.input.state.rows[0][0]===(row.input.path*2|row.input.direction)&&!row.input.state.rows.slice(1).some(r=>r[0]===(row.input.path*2|row.input.direction)));assert.ok(row);const result=execute(row.input);assert.deepEqual(result.state.rows,Array.from({length:12},()=>[-1,3,0]));assert.deepEqual(result.events,[{method:'initRoute',path:row.input.path,direction:row.input.direction,mode:1}]);
});
test('copied raw byte two controls continuation while byte three remains the route transition byte',()=>{
 const row=source.cases.find(row=>row.expected.events.some(e=>e.method==='extendCache'&&e.cursor.continuationByte===0));assert.ok(row);assert.deepEqual(execute(row.input),row.expected);assert.ok(row.input.state.rows.some(r=>r[1]===8));
});
test('missing route providers fail before changing caller-owned cache rows',()=>{const state=structuredClone(source.cases[0].input.state),before=structuredClone(state);assert.throws(()=>nativeVehicleShiftRouteCache(state,0,0,{}),/providers required/);assert.deepEqual(state,before);});
