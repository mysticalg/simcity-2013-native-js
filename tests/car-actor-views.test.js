import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBindCarActorViews} from '../src/car-actor-views.js';
import {nativeResetCarActor} from '../src/car-actor-state.js';
import {nativeCarHasUsableRoute} from '../src/car-queue-preparation.js';
import {nativeCarFindViableRoad} from '../src/car-viable-road.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-actor-state.json',import.meta.url))).cases[0];
const fresh=()=>nativeResetCarActor(structuredClone(source.initial),source.defaults);

test('source-wait and twelve-path views stay coupled to actual cache rows across replacement, serialization and reset',()=>{
 const actor=fresh(),view=actor.cachedRoute;
 actor.sourceWaitPath9c=17;assert.equal(actor.rows[0][0],17);assert.equal(view[0],17);
 view[0]=0xffff;assert.equal(actor.sourceWaitPath9c,-1);assert.equal(actor.rows[0][0],-1);
 actor.rows[0]=[7,9,23];assert.equal(actor.sourceWaitPath9c,7);assert.equal(view[0],7);assert.equal(nativeCarHasUsableRoute(actor),true);
 view[0]=11;assert.deepEqual(actor.rows[0],[11,9,23]);actor.candidateIndex58=4;assert.equal(actor.field58,4);
 const saved=JSON.stringify(actor);assert.ok(!saved.includes('cachedRoute'));assert.ok(!saved.includes('sourceWaitPath9c'));assert.ok(!saved.includes('candidateIndex58'));
 const restored=nativeBindCarActorViews(JSON.parse(saved));assert.equal(restored.cachedRoute[0],11);assert.equal(restored.sourceWaitPath9c,11);assert.equal(restored.candidateIndex58,4);
 restored.cachedRoute[0]=3;assert.equal(actor.sourceWaitPath9c,11,'a separately restored actor owns separate rows');
 nativeResetCarActor(actor,source.defaults);assert.equal(actor.cachedRoute,view);assert.equal(actor.candidateIndex58,0);assert.equal(actor.sourceWaitPath9c,-1);assert.ok(view.every(path=>path===-1));
 actor.field58=0xffffffff;assert.equal(actor.candidateIndex58,-1,'comparison reads the original signed candidate index');
});

test('actual viable-road selection writes its competition index into the same raw slot used by actor reset',()=>{
 const actor=fresh();actor.field58=1;
 const common={candidates:[0,1,2],sinkIndex:0,entryIndex:0,position:[10,20,0]},contexts=common.candidates.map(index=>({index,capacity30:1,searching105:0,refreshes:0,sweeps:0}));
 const result=nativeCarFindViableRoad({shapes:[{competition38:1}],nearestRadius:100},actor,common,{contextForSink:index=>contexts[index],nearestRoad:()=>({segmentIndex:0,parameter:.5}),refreshContext:context=>{context.refreshes++;},allowEmptySink(){throw Error('Each actual context has positive capacity');},sweepContext:(context,budget)=>{assert.equal(budget,2000);context.sweeps++;},directionalCosts:context=>context.index<2?[Math.fround(3.4028234663852886e38),Math.fround(3.4028234663852886e38)]:[0,1]});
 assert.deepEqual(result,{segmentIndex:0,parameter:.5});assert.equal(common.sinkIndex,2);assert.equal(actor.field58,2);assert.equal(actor.candidateIndex58,2);
 actor.field58=0;assert.equal(actor.candidateIndex58,0,'raw owner writes are immediately visible through the older routing interface');
});
