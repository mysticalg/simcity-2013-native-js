import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeConstructCommonAgent} from '../src/car-common-initialization.js';
import {nativeCompleteCarHandler} from '../src/transport-handler-completion.js';
import {nativeRemoveCarQueueRecord,nativeRemovePrivateCarQueue,nativeRemovePrivateCarQueueRecord,nativeRemovePublicCarQueue,nativeReleaseCarExternalRoute,nativeDestroyCarActor} from '../src/car-actor-completion.js';
import {nativeVehicleCompactQueue} from '../src/vehicle-queue-compaction.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-completion.json',import.meta.url))),queue=ids=>ids.map(id=>[0,0,0,0,id>>>0]),ids=records=>records.map(row=>row[4]|0);

test('Vehicle completion, native entry-list marking and common reset match 128 whole original executions',()=>{
 assert.equal(fixture.handlerCases.length,128);
 for(const {input:row,expected}of fixture.handlerCases){
  const calls=[],common={...nativeConstructCommonAgent(row.defaults),entryIndex:row.entryIndex,sinkIndex:0,queueIdentity:row.queueIdentity,maxSpeed:12,elapsed:4,candidates:[1,2]},state={identity30:0x54abdf8c,records:new Map([[7,common]]),active:[...row.active],initialized:[...row.initialized],entries:row.entries.map(values=>({ids:[...values]}))};
  nativeCompleteCarHandler(state,7,{commonDefaults:row.defaults,releaseExternalRoute:(identity,id)=>calls.push(['external',identity,id]),removePrivateQueue:(id,identity)=>{calls.push(['private',id,identity]);return row.privateRemoved;},removePublicQueue:(id,identity)=>{calls.push(['public',id,identity]);return false;},removeActor:id=>calls.push(['destroy',id])});
  assert.deepEqual({calls,active:state.active,initialized:state.initialized,entries:state.entries.map(row=>row.ids),common},expected);
 }
});

test('private removal and public/secondary fallback match 384 whole original executions and exact queue markers',()=>{
 assert.equal(fixture.queueCases.length,384);
 for(const {input:row,expected}of fixture.queueCases){
  const calls=[],actor={flags:row.temporary?0x400:0,sourceReference:[...row.sourceReference],reservations:[],resourceBudget:1},common={sinkIndex:row.sinkIndex},primary=row.queues.map(directions=>({queues:directions.map(queue)})),secondary=row.secondary.map(directions=>({queues:directions.map(queue)})),sourceStates=new Map(row.sourceExists?[[11,{pathRows:primary}]]:[]);
  const p={getActor:()=>row.actorExists?actor:null,getCommon:()=>common,unitReferenceIndex:()=>row.unitIndex,actorDefaults:{sourceReference:row.resetReference},releaseTemporaryCurve:value=>{assert.equal(value,actor);calls.push(['releaseTemporary']);},contextForSink:()=>assert.fail('native empty reservations do not query a context'),reservationCounter:()=>assert.fail(),notifyRouteChange:()=>assert.fail()};
  const result=row.stage==='private'?nativeRemovePrivateCarQueue({sourceStates},7,row.queueIdentity,p):nativeRemovePublicCarQueue({primary,secondary},7,row.queueIdentity,p);
  assert.deepEqual({result,queues:primary.map(row=>row.queues.map(ids)),secondary:secondary.map(row=>row.queues.map(ids)),sourceReference:actor.sourceReference,calls},expected);
 }
});

test('external route ownership releases before actor storage and scene destruction, preserving other actors',()=>{
 const route={words:[18,0,8,0,0,0,0,0,0,0,0,0,0,0]},actor={routeState:route,reservations:[{key:0,encodedPath:6,amount:1}],resourceBudget:0},other={id:13},actors=new Map([[7,actor],[13,other]]),manager={vehicleActors:actors,pendingIds:[13,7,17,7],routeOrigin:[1,2,3]},calls=[],counter={amount:1},common={sinkIndex:0};
 const p={dispatchRouteRelease:(id,amount,kind,transaction)=>calls.push(['release',id,amount,kind,transaction]),releaseRouteOwner:(value,flag)=>{assert.equal(value,route);assert.equal(flag,1);calls.push(['owner']);value.words[0]=0xffffffff;},getCommon:()=>common,contextForSink:()=>({}),reservationCounter:()=>counter,notifyRouteChange:(_,path)=>calls.push(['path',path]),unregisterScene:id=>{assert.equal(actors.has(id),false);calls.push(['scene',id]);}};
 nativeReleaseCarExternalRoute(manager,0x54abdf8c,7,p);assert.deepEqual(manager.pendingIds,[13,17,7]);assert.equal(actors.has(7),true);assert.deepEqual(route.words,[0xffffffff,0,0,0,0,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0,0,0x3f800000,0x40000000,0x40400000]);
 nativeDestroyCarActor({actors},7,p);assert.deepEqual(calls,[['release',18,8,1000,7],['owner'],['path',3],['scene',7]]);assert.equal(counter.amount,0);assert.equal(actor.resourceBudget,1);assert.deepEqual(actor.reservations,[]);assert.deepEqual([...actors],[[13,other]]);
});

test('completed public and private cars retain unsigned native marker bits for the next frame compactor',()=>{
 for(const privateQueue of[false,true]){
  const rows=queue([13,7,17]),actor={sourceReference:[11,2],reservations:[],resourceBudget:1};
  const removed=privateQueue?nativeRemovePrivateCarQueueRecord(rows,7,{getActor:()=>actor,getCommon:()=>({sinkIndex:0}),actorDefaults:{sourceReference:[0xffffffff,0xffffffff]},contextForSink:()=>assert.fail('No reservations'),reservationCounter:()=>assert.fail('No reservations'),notifyRouteChange:()=>assert.fail('No reservations')}):nativeRemoveCarQueueRecord(rows,7);
  assert.equal(removed,true);assert.equal(rows[1][4],0xffffffff);
  assert.equal(nativeCarQueueRecordView(rows[1]).agentId,-1);
  nativeVehicleCompactQueue(rows);assert.deepEqual(ids(rows),[13,17]);
 }
});
