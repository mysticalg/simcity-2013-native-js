import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarDestinationApproach} from '../src/car-destination-approach.js';
import {nativeVehicleStepRoadFrame} from '../src/vehicle-road-frame.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-destination-approach.json',import.meta.url)));
test('non-drone destination approach matches 512 complete original executions with real frame/cubic/lane arithmetic',()=>{
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),calls=[],actor={flags:r.flags,reservations:r.empty?[]:[{key:100}],curve:[[0,0,0],[1,0,0],[2,0,0],[3,0,0]],curveSamples:Array.from({length:10},(_,i)=>i),field178:.75,stopDistance174:r.stop},record={agentId:7},common={position:r.position,direction:r.direction},output={nextParameter:.25,overflow:9,removeOld:false};
  const p={reservationTarget:key=>{calls.push(['target',key]);return {sinkIndex:r.sinkIndex,unitIndex:11};},unitForIndex:unit=>{calls.push(['unit',unit]);return {frame:r.frame};},releaseCurve(){calls.push(['releaseCurve']);},attemptArrival(car,value,id){assert.equal(car,actor);assert.equal(value,common);calls.push(['arrive',id]);return r.arrival;},attachTarget(car,value,entry,unit,key){assert.equal(car,actor);assert.equal(value,common);assert.equal(entry,record);calls.push(['attach',entry.agentId,unit,key,0,false,true]);if(r.attach){actor.curve=r.privateCurve;actor.connectionType1cc=0;}return r.attach;}};
  nativeCarDestinationApproach({identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,roadStyles:[{laneCount:r.laneCount,width:r.width,offset:r.offset}]},actor,record,common,r.travel,output,p);
  assert.deepEqual({flags:actor.flags,curve:actor.curve,samples:actor.curveSamples,field178:actor.field178,...output,calls},row.expected,`original approach ${index}`);
 }
});
test('successful incoming curves continue through complete original motion/pose sequences independently of road cursors',()=>{
 assert.ok(fixture.frames.length>50);
 const bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);};
 for(const[index,row]of fixture.frames.entries()){
  const r=structuredClone(row.input),actor={flags:r.flags,curve:r.curve,curveSamples:r.samples,field178:r.field178,currentSpeed:r.speed,targetSpeed:r.speed,speedChange:0,acceleration:2,stopCountdown:100,stoppedTime:0,angle194:0},common={position:r.position,direction:r.direction,elapsed:0,lifetime:100000};
  const road={samples:Array.from({length:10},(_,i)=>100*(i+1)),queues:[[[bits(.5),bits(.5),bits(2.5),bits(2.5),7]],[]],pose:{handlerIdentity:r.identity30,leftHandTraffic:r.leftHandTraffic,laneWidth:r.width,laneOffset:r.offset,stoppedTimeLimit:1000,orientationReference:[0,0,1],verticalFallback:[1,0,0]}},record=nativeCarQueueRecordView(road.queues[0][0]);
  const frame={primary:[road],secondary:[],getAgent:()=>actor,getCommon:()=>common,context:{},prepare(){},retirement:{attempts(){throw Error('Incoming worker cannot retire while moving');},drawIndex(){throw Error('No retirement draw');},removeAgent(){throw Error('No silent removal');}}};
  for(const[step,expected]of row.steps.entries()){
   nativeVehicleStepRoadFrame(frame,r.delta);
   assert.deepEqual({flags:actor.flags,field178:actor.field178,record:[record.previousParameter,record.nextParameter,record.previousLane,record.nextLane,record.agentId],position:common.position,direction:common.direction,currentSpeed:actor.currentSpeed,elapsed:common.elapsed,stopCountdown:actor.stopCountdown,stoppedTime:actor.stoppedTime},expected,`original incoming frame ${index}/${step}`);
  }
 }
});
