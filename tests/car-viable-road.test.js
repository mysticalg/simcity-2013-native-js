import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarFindViableRoad} from '../src/car-viable-road.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-viable-road.json',import.meta.url)));
function run(input){
 const calls=[],contexts=input.contexts.map(row=>({...row,capacity30:row.capacity,searching105:2})),actor={candidateIndex58:input.candidateIndex58},common={candidates:input.candidates,sinkIndex:7,entryIndex:0,position:[0,0,0]},state={shapes:[{competition38:input.competition}],nearestRadius:100};
 const identify=context=>contexts.indexOf(context),providers={
  contextForSink(sink,flag){calls.push(['context',sink,flag]);return input.contexts[sink].exists?contexts[sink]:null;},
  nearestRoad(position,radius,context){assert.equal(position,common.position);assert.equal(radius,100);const id=identify(context);calls.push(['nearest',id]);return context.nearest?{segmentIndex:3,parameter:.25}:null;},
  refreshContext(context){assert.equal(context.searching105,1);calls.push(['refresh',identify(context)]);},
  allowEmptySink(sink){calls.push(['empty',sink]);return input.contexts[sink].override==='true';},
  sweepContext(context,budget){assert.equal(context.searching105,1);calls.push(['sweep',identify(context),budget]);},
  directionalCosts(context,path){assert.equal(path,3);return context.costs;},
 };
 const result=nativeCarFindViableRoad(state,actor,common,providers);
 return {actual:{result,sinkIndex:common.sinkIndex,candidateIndex58:actor.candidateIndex58,searching105:contexts.map(context=>context.searching105),calls},state,actor,common,providers,contexts};
}
test('ordered route-context viability matches 300 complete original searches, including typed empty-sink gates and competition',()=>{
 assert.equal(fixture.cases.length,300);
 for(const [index,row]of fixture.cases.entries())assert.deepEqual(run(row.input).actual,row.expected,'original viable context '+index);
});
test('the native zero-capacity rejection retains its searching byte without pretending that the context was swept',()=>{
 const row=fixture.cases.find(row=>row.input.candidates.length===1&&row.input.contexts[row.input.candidates[0]].exists&&row.input.contexts[row.input.candidates[0]].nearest&&row.input.contexts[row.input.candidates[0]].capacity===0&&row.input.contexts[row.input.candidates[0]].override!=='true');
 const {actual}=run(row.input),id=row.input.candidates[0];
 assert.equal(actual.result,null);assert.equal(actual.searching105[id],1);assert.ok(!actual.calls.some(call=>call[0]==='sweep'));
});
test('missing route producers cannot be interpreted as a viable destination',()=>{
 const {state,actor,common,providers}=run(fixture.cases[0].input),before=structuredClone({actor,common});
 delete providers.sweepContext;
 assert.throws(()=>nativeCarFindViableRoad(state,actor,common,providers),/consumers/);
 assert.deepEqual({actor,common},before);
});
test('a rejected nearest hit retains its native output-pointer writes without reporting a viable context',()=>{
 const {state,actor,common,providers}=run(fixture.cases[0].input),output={parameter:17,segmentIndex:-1};
 common.candidates=[0];providers.contextForSink=()=>({capacity30:0});providers.nearestRoad=()=>({segmentIndex:4,parameter:.75});providers.allowEmptySink=()=>false;
 assert.equal(nativeCarFindViableRoad(state,actor,common,providers,output),null);assert.deepEqual(output,{parameter:.75,segmentIndex:4});
});
