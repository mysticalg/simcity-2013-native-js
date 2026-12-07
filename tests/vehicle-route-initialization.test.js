import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleInitializeRouteCache} from '../src/vehicle-route-cache.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-route-initialization.json',import.meta.url)));
function run(input){
 const state=structuredClone(input.state),events=[],common={sinkIndex:5},record={agentId:7,nextParameter:.25};
 const result=nativeVehicleInitializeRouteCache(state,common,record,input.path,input.direction,input.continuationByte,{
  isActivePath:path=>path<3&&input.active,
  getRouteContext(sinkIndex,mode){events.push({method:'context',sinkIndex,mode});return 'route-context';},
  enterPath(car,unit,id,parameter,path,direction){assert.equal(car,state);assert.equal(unit,common);events.push({method:'enter',id,parameter,path,direction});},
  extendCache(car,cursor,index,context,queueRecord){
   assert.equal(car,state);assert.equal(context,'route-context');assert.equal(queueRecord,record);events.push({method:'extend',index,cursor:{...cursor}});
   const output=input.extensions[index];state.rows[index]=[...output.row];cursor.encoded=output.row[0];cursor.path=cursor.encoded>>1;cursor.direction=cursor.encoded&1;cursor.continuationByte=output.continuationByte;
  },
 });
 return {result,state,events};
}
test('complete first route-cache initialization matches 96 original executions, including invalid paths and terminal extension results',()=>{
 assert.equal(fixture.cases.length,96);
 for(const [index,row]of fixture.cases.entries())assert.deepEqual(run(row.input),row.expected,`original route initialization ${index}`);
});
test('a terminal extension fails admission even though the starting path is valid and its entry pose was applied',()=>{
 const row=fixture.cases.find(row=>row.input.active&&row.input.path===0&&row.input.extensions[5].row[0]===-1);
 const result=run(row.input);assert.equal(result.result,false);assert.equal(result.events[1].method,'enter');
 assert.deepEqual(result.state.rows[5],row.input.extensions[5].row,'the terminal producer retains its own bytes');
 assert.deepEqual(result.state.rows.slice(6),Array.from({length:6},()=>[-1,3,0]));
});
test('route classification eight suppresses the next continuation and an inactive path preserves all state',()=>{
 const row=fixture.cases.find(row=>row.input.active&&row.input.path===0&&row.input.extensions[11].row[0]===-1),result=run(row.input);
 assert.equal(result.events.find(event=>event.method==='extend'&&event.index===3).cursor.continuationByte,0);
 const inactive=structuredClone(row.input);inactive.active=false;
 assert.deepEqual(run(inactive),{result:false,state:inactive.state,events:[]});
});
