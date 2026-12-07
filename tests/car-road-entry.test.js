import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeCarRoadEntry} from '../src/car-road-entry.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-road-entry.json',import.meta.url)));
function setup(input){
 const calls=[],actor={laneBias:.25,distance78:11,laneBytes:[5,6,7]},common={sinkIndex:5,queueIdentity:-1,position:[...input.sourcePosition],direction:[7,8,9]};
 const state={pathProfiles:Array.from({length:4},()=>({styleIndex:input.styleIndex})),roadStyles:Array.from({length:3},()=>({laneCount:input.laneCount,variation:input.variation})),pathFlags:[0,0,0,input.pathFlags],nearestRadius:100,leftHandTraffic:input.leftHandTraffic,random:{word:input.seed}};
 const hit={segmentIndex:3,parameter:input.parameter},context={distance78:17};
 const providers={
  getActor(id){calls.push(['actor',id]);return actor;},
  findViableRoad(car,record){assert.equal(car,actor);assert.equal(record,common);calls.push(['viable']);return input.viable?hit:null;},
  contextForSink(sink,flag){calls.push(['context',sink,flag]);return context;},
  nearestRoad(position,radius,ctx){assert.equal(position,common.position);assert.equal(radius,100);assert.equal(ctx,context);calls.push(['nearest']);return input.nearest?hit:null;},
  curve(path){calls.push(['curve',path]);return input.controls;},
  ordinaryDirection(ctx,id,path,t){assert.equal(ctx,context);calls.push(['direction',id,path,t]);return input.direction;},
  prepareActor(id,target){calls.push(['prepare',id,target]);},
  transactionReference(id){calls.push(['reference',id]);return {slot:id,stamp:123};},
  resolveTransactionReference(ref){calls.push(['resolve',ref.slot]);return input.referenceValid?ref.slot:-1;},
  initializeRoute(car,record,entry,path,direction,one){assert.equal(car,actor);assert.equal(record,common);calls.push(['route',structuredClone(entry),path,direction,one]);return input.route;},
  enqueue(car,entry,path,direction){assert.equal(car,actor);calls.push(['enqueue',structuredClone(entry),path,direction]);},
 };
 if(input.useNativeViability){
  delete providers.findViableRoad;common.candidates=[5];common.entryIndex=0;actor.candidateIndex58=0;state.shapes=[{competition38:0}];context.capacity30=1;context.searching105=0;
  providers.refreshContext=ctx=>{assert.equal(ctx,context);calls.push(['refresh']);};
  providers.allowEmptySink=()=>{throw Error('Nonempty source case must not query empty-sink override');};
  providers.sweepContext=(ctx,budget)=>{assert.equal(ctx,context);calls.push(['sweep',budget]);};
  providers.directionalCosts=()=>[input.reachable?0:Math.fround(3.4028234663852886e38),Math.fround(3.4028234663852886e38)];
 }
 return {actor,common,state,providers,calls,context};
}
test('complete road entry matches 224 original executions, including 16 with native context search, RNG, curve math and failure writes',()=>{
 assert.equal(fixture.cases.length,224);
 for(const [index,row]of fixture.cases.entries()){
  const {actor,common,state,providers,calls,context}=setup(row.input),result=nativeInitializeCarRoadEntry(state,common,2,row.input.spawn,providers);
  if(row.input.useNativeViability){delete common.candidates;delete common.entryIndex;delete actor.candidateIndex58;delete context.capacity30;delete context.searching105;}
  assert.deepEqual({result,calls,common,actor,context,randomWord:state.random.word},row.expected,'original road entry '+index);
 }
});
test('failed route initialization keeps the native pose and RNG but never enqueues or commits lane bytes',()=>{
 const row=fixture.cases.find(row=>!row.input.route&&row.input.referenceValid&&row.input.styleIndex===1&&row.input.laneCount>0);
 const {actor,common,state,providers,calls}=setup(row.input);
 assert.equal(nativeInitializeCarRoadEntry(state,common,2,row.input.spawn,providers),false);
 assert.notEqual(common.queueIdentity,-1);assert.notEqual(state.random.word,row.input.seed);
 assert.deepEqual(actor.laneBytes,[5,6,7]);assert.ok(!calls.some(call=>call[0]==='enqueue'));
});
test('road entry requires the actual route and scene consumers before changing state',()=>{
 const {actor,common,state,providers}=setup(fixture.cases[0].input),before=structuredClone({actor,common,state});
 delete providers.enqueue;
 assert.throws(()=>nativeInitializeCarRoadEntry(state,common,2,false,providers),/consumers/);
 assert.deepEqual({actor,common,state},before);
});
