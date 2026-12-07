import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarOrdinaryRoadDirection} from '../src/car-road-direction.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-road-direction.json',import.meta.url)));
function properties(kind){
 if(kind==='null')return null;
 return {get(key){assert.equal(key,0xdb74e1e);if(kind==='missing')return null;
  const value=['true','arrayTrue'].includes(kind)?1:0;
  return {type:kind==='wrongType'?13:1,flags:kind.startsWith('array')?0x10:0,value:kind.startsWith('array')?[value]:value};
 }};
}
function setup(input){
 const calls=[],state={leftHandTraffic:input.leftHandTraffic,routeRandom:{word:input.seed}},common={position:input.sourcePosition},context={};
 const providers={
  sourceProperties(id){calls.push(['source',id]);return properties(input.sourceKind);},
  pathProperties(path){calls.push(['path',path]);return properties(input.pathKind);},
  curve(path){calls.push(['curve',path]);return input.controls;},
  contextDirection(ctx,path,t,flag){assert.equal(ctx,context);calls.push(['direction',path,t,flag]);return input.contextDirection;},
  transactionKey(id){calls.push(['key',id]);return 77;},
  directedCost(ctx,key,path,direction,t,end,flag){assert.equal(ctx,context);assert.deepEqual([key,path,t,end,flag],[77,3,input.parameter,1-direction,0]);calls.push(['cost',direction]);return input.costs[direction];},
 };
 return {calls,state,common,context,providers};
}
test('ordinary direction matches 294 complete original cases with source/path typed overrides, cost comparisons, ties and handedness',()=>{
 assert.equal(fixture.cases.length,294);
 for(const [index,row]of fixture.cases.entries()){
  const {calls,state,common,context,providers}=setup(row.input),direction=nativeCarOrdinaryRoadDirection(state,common,2,3,row.input.parameter,context,providers);
  assert.deepEqual({direction,randomWord:state.routeRandom.word,calls},row.expected,'original ordinary direction '+index);
 }
});
test('source true suppresses path override and early spawn-side direction is not inverted twice',()=>{
 const row=fixture.cases.find(row=>row.input.sourceKind==='true'&&row.input.pathKind==='false'&&row.input.leftHandTraffic);
 const {calls,state,common,context,providers}=setup(row.input);
 nativeCarOrdinaryRoadDirection(state,common,2,3,row.input.parameter,context,providers);
 assert.ok(!calls.some(call=>call[0]==='path'||call[0]==='curve'));
});
test('missing source/cost consumers cannot become a guessed direction',()=>{
 const {state,common,context,providers}=setup(fixture.cases[0].input);delete providers.directedCost;
 assert.throws(()=>nativeCarOrdinaryRoadDirection(state,common,2,3,.4,context,providers),/consumers/);
});
