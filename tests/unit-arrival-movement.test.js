import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeMoveCarInboundUnitQueue,nativeMoveCarInboundUnitStorage} from '../src/unit-arrival-movement.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-arrival-movement.json',import.meta.url)));
function setup(input,raw){
 const r=structuredClone(input),calls=[],copies=[],actor={...r.actor,sourceReference:[11,19],sourceDefinition48:77,sourceInstance54:9,reservations:r.hasReservation?[{key:100}]:[],curve:r.curves[r.path]},common={elapsed:r.elapsed,sinkIndex:3,queueIdentity:0,position:[11,22,33],direction:[1,0,0]},unit={frame:{flags:2,position:[100,200,5],scale:1,axes:[1,0,0,0,1,0,0,0,1]}},scene={graph:{...r.graph,pathBindings:[{connectionType:0}]},pathSamples:r.samples};
 let record={agentId:7,previousParameter:r.parameter,nextParameter:r.nextParameter,previousLane:.5,nextLane:.75},queue;
 if(raw){const bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);};queue=[[bits(r.parameter),bits(r.nextParameter),bits(.5),bits(.75),7]];record=nativeCarQueueRecordView(queue[0]);}
 const source={pathRows:Array.from({length:3},()=>({queues:[[],[]]}))},sources=new Map();sources.get=key=>{assert.equal(key,11);calls.push(['source']);return r.sourceExists?source:undefined;};
 const p={getActor:id=>{calls.push(['actor',id]);return actor;},getCommon:id=>{assert.equal(id,7);return common;},unitForReference:ref=>{calls.push(['unit',ref]);return r.unitExists?unit:null;},reservationTarget:key=>{calls.push(['target',key]);return {capacity:r.capacity};},resolveUnitSceneForUnit(value,def,instance){assert.equal(value,r.unitExists?unit:null);calls.push(['scene',value===null?null:11,def,instance]);return r.sceneExists?scene:null;},retargetInbound(entry,car,value){assert.deepEqual(entry,record);assert.equal(car,actor);assert.equal(value,common);calls.push(['retarget',entry.agentId,car.flags]);car.flags=(car.flags^32)>>>0;car.currentSpeed=1;entry.agentId=-1;value.sinkIndex=-1;},attemptArrival(car,value,id){assert.equal(car,actor);assert.equal(value,common);calls.push(['arrive',id]);return r.arrival;},
  enqueueUnitPath(target,words){const path=source.pathRows.findIndex(row=>row.queues[0]===target),b=new DataView(new ArrayBuffer(20));words.forEach((n,i)=>b.setUint32(i*4,n,true));const copied=[...Array.from({length:4},(_,i)=>b.getFloat32(i*4,true)),b.getInt32(16,true)];calls.push(['enqueue',path,copied]);copies.push([path,copied]);target.push(words);},
  releaseCurve(){calls.push(['releaseCurve']);},chooseReturnLane(id,car,ref,mode){assert.equal(car,actor);calls.push(['chooseLane',id,ref,mode]);return r.lane;},advancePublic(value,path,direction,overflow){assert.equal(value.agent,actor);assert.deepEqual(value.record,record);calls.push(['public',path,direction,overflow]);value.outputs.queueIdentity=88;}
 };
 const state={delta:r.delta,identity30:0x54abdf8c,leftHandTraffic:false,roadStyles:[{laneCount:1,width:3,offset:-1.5}],sourceStates:sources,primary:[{endpointReferences:[0,1234]}]};
 const snapshot=()=>({flags:actor.flags,currentSpeed:actor.currentSpeed,stopCountdown:actor.stopCountdown,stoppedTime:actor.stoppedTime,angle194:actor.angle194,laneBytes:actor.laneBytes,curve:actor.curve,elapsed:common.elapsed,sinkIndex:common.sinkIndex,queueIdentity:common.queueIdentity,position:common.position,direction:common.direction,record:[record.previousParameter,record.nextParameter,record.previousLane,record.nextLane,record.agentId],copies,calls});
 return {r,record,queue,state,p,snapshot};
}
test('whole inbound private movement matches 512 complete original executions including pending markers, retries and public returns',()=>{
 for(const[index,row]of fixture.cases.entries())for(const raw of[false,true]){const v=setup(row.input,raw);if(raw)nativeMoveCarInboundUnitStorage(v.state,v.queue,v.r.path,v.p);else nativeMoveCarInboundUnitQueue(v.state,[v.record],v.r.path,v.p);assert.deepEqual(v.snapshot(),row.expected,`original inbound ${index}/${raw}`);}
});
