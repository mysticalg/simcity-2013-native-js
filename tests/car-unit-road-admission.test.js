import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAdmitCarFromUnit} from '../src/car-unit-road-admission.js';
import {nativeVehicleInitializeRouteCache} from '../src/vehicle-route-cache.js';
import {nativeVehicleQueueInsertion} from '../src/vehicle-queue-insert.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-unit-road-admission.json',import.meta.url)));

test('building-to-road admission matches 384 complete original executions, including first-word acceptance, retained RNG and position-only spawn',()=>{
 assert.equal(fixture.routine,'00729ed0');assert.equal(fixture.cases.length,384);assert.ok(fixture.cases.some(row=>!row.input.initializeResult&&row.expected.result));assert.ok(fixture.cases.some(row=>row.input.initializeResult&&!row.expected.result));
 for(const [index,row]of fixture.cases.entries()){
  const input=row.input,calls=[],actor={flags:0,laneBias:input.initialBias,rows:Array.from({length:12},()=>[-1,3,0])},common={sinkIndex:input.sinkIndex,candidates:input.candidates,queueIdentity:77,position:[9,8,7],direction:[6,5,4]},contexts=input.capacities.map((capacity,j)=>({capacity30:capacity,distance78:17+j})),state={pathProfiles:Array.from({length:4},()=>({styleIndex:1})),roadStyles:[null,{laneCount:input.laneCount,variation:input.variation}],random:{word:input.seed}},unit={};
  const result=nativeAdmitCarFromUnit(state,common,2,3,input.direction,input.parameter,{
   getActor(id){calls.push(['actor',id]);return actor;},prepareActor(id,target){calls.push(['prepare',id,target]);actor.flags=input.preparedFlags;actor.rows[0][0]=-1;},
   contextForSink(candidate,flag){calls.push(['context',candidate,flag]);return contexts[candidate];},updateSink(car,value,id){assert.equal(car,actor);assert.equal(value,common);calls.push(['sinkUpdate',common.sinkIndex,id]);},
   transactionReference(id){calls.push(['reference',id]);return {slot:id,stamp:19};},resolveTransactionReference(ref){calls.push(['resolve',ref.slot]);return input.referenceValid?ref.slot:-1;},
   initializeRoute(car,value,record,path,direction,flag){assert.equal(car,actor);assert.equal(value,common);calls.push(['route',structuredClone(record),path,direction,flag]);actor.rows[0][0]=input.firstWord;return input.initializeResult;},
   enqueue(car,record,path,direction){assert.equal(car,actor);assert.equal(common.queueIdentity,-1);calls.push(['enqueue',structuredClone(record),path,direction]);},
   transactionUnitIndex(id,offset){calls.push(['unitIndex',id,offset]);return input.unitIndex;},visualUnitForIndex(id){calls.push(['visualUnit',id]);return input.visualExists?unit:null;},sinkForIndex(index){calls.push(['sink',index]);return {identity:0x1bb6f93b};},consumeSpawnPose(value,sink){assert.equal(value,unit);calls.push(['consume',sink]);return input.pose==='none'?null:{position:input.pose==='sentinel'?input.sentinel:[11,22,33],direction:[1,0,0]};},spawnPoseSentinel:input.sentinel,
  });
  assert.deepEqual({result,calls,sinkIndex:common.sinkIndex,queueIdentity:common.queueIdentity,flags:actor.flags,laneBias:actor.laneBias,firstWord:actor.rows[0][0],randomWord:state.random.word,contextDistances:contexts.map(c=>c.distance78),position:common.position,direction:common.direction},row.expected,`original building admission ${index}`);
 }
});

test('actual cache initialization may return false while original unit entry still enqueues its valid first path',()=>{
 const actor={flags:0,controlByte:8,laneBias:.5,backupEntry60:-1,rows:Array.from({length:12},()=>[-1,3,0])},common={sinkIndex:0,entryIndex:0,candidates:[0],queueIdentity:77,position:[9,8,7],direction:[6,5,4]},context={capacity30:1,distance78:0},queue=[],entered=[],results=[];
 const state={pathProfiles:[{styleIndex:0}],roadStyles:[{laneCount:1,variation:0}],random:{word:7}},bits=value=>{const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);};
 const admitted=nativeAdmitCarFromUnit(state,common,2,0,0,.5,{getActor:()=>actor,prepareActor(){actor.flags=0;},contextForSink:()=>context,updateSink(){},transactionReference:()=>({slot:2,stamp:19}),resolveTransactionReference:ref=>ref.slot,
  initializeRoute(car,value,record,path,direction,flag){
   const result=nativeVehicleInitializeRouteCache(car,value,record,path,direction,flag,{isActivePath:key=>key===0,getRouteContext:()=>context,enterPath:(a,c,id,parameter,p,d)=>entered.push({id,parameter,path:p,direction:d}),extendCache(a,cursor,index){a.rows[index]=[-1,3,0];cursor.encoded=-1;}});results.push(result);return result;
  },
  enqueue(car,record,path,direction){const result=nativeVehicleQueueInsertion({records:queue,record:[bits(record.previousParameter),bits(record.nextParameter),bits(record.previousLane),bits(record.nextLane),record.agentId],flags:car.flags,storedContext:car.backupEntry60,displayContext:common.entryIndex,pathIndex:path,pathFlags:0,contextIndex:-1});assert.deepEqual(result.sceneChanges,[]);car.flags=result.flags;if(result.inserted)queue.push(result.record);},
  transactionUnitIndex:()=>-1,
 });
 assert.equal(admitted,true);assert.deepEqual(results,[false]);assert.deepEqual(entered,[{id:2,parameter:.5,path:0,direction:0}]);assert.deepEqual(actor.rows[0],[0,3,0]);assert.ok(actor.rows.slice(1).every(row=>row[0]===-1));assert.equal(queue.length,1);assert.equal(queue[0][4],2);assert.equal(common.queueIdentity,0);
 // This deliberately terminal producer tests admission semantics only. It
 // supplies no destination, moving journey, arrival or extra continuation.
});
