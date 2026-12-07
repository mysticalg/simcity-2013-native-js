import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarRoadObstruction} from '../src/car-road-obstruction.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-obstruction.json',import.meta.url)));
function setup(input){
 const r=structuredClone(input),actor=r.actor,calls=[],state={roadGraph:{},distance2a4:r.distance2a4,primary:r.paths,laneIntervals:r.paths.map(()=>({minimum:[0,0,0,0],maximum:[1,1,1,1]}))},context={};let selected=0;
 const p={getActor(id){calls.push(['actor',id]);assert.ok(r.others[id]);return r.others[id];},requiresCurveTransition(path){calls.push(['special',path]);return false;},getCommon:id=>{assert.equal(id,7);return {sinkIndex:5};},contextForSink(sink,flag){calls.push(['context',sink,flag]);assert.equal(sink,5);return context;},selectRoute(value,request){assert.equal(value,context);calls.push(['select',{...request}]);const choice=r.selections[selected++];assert.ok(choice);if(choice.actorControl!==null)actor.controlByte=choice.actorControl;return {encoded:choice.encoded,controlBit:choice.controlBit};}};
 return {r,actor,state,p,calls};
}
test('ordinary and entry obstruction matches 384 complete original bodies with real front blockers, sampled roads and cache traversal',()=>{
 assert.equal(source.cases.length,384);assert.ok(source.routines.includes('0072b890'));
 for(const[index,row]of source.cases.entries()){const v=setup(row.input),output={value:99},distance=nativeCarRoadObstruction(v.state,{agentId:7,previousParameter:v.r.parameter},v.actor,v.r.lane,0,v.r.direction,output,v.p);assert.deepEqual({distance,blocker:output.value,controlByte:v.actor.controlByte,calls:v.calls},row.expected,`original obstruction ${index}`);}
});
test('missing special-path data does not turn an incomplete obstruction owner into a clear road',()=>{
 const row=source.cases.find(row=>row.expected.calls.some(call=>call[0]==='special')),v=setup(row.input);delete v.p.requiresCurveTransition;assert.throws(()=>nativeCarRoadObstruction(v.state,{agentId:7,previousParameter:v.r.parameter},v.actor,v.r.lane,0,v.r.direction,{value:99},v.p),/special-path registry required/);
});
