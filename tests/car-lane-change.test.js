import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBuildCarLaneChangeCurve,nativeBeginCarLaneChange} from '../src/car-lane-change.js';
import {nativeVehicleStepRoadFrame} from '../src/vehicle-road-frame.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-lane-change.json',import.meta.url)));
function setup(input){
 const r=structuredClone(input),actor={flags:r.flags,currentSpeed:r.currentSpeed,laneBytes:[r.lane,r.lane,r.lane],field198:17,laneChangeCurve:Array.from({length:4},(_,j)=>[j,4+j,8+j]),laneChangeSamples:Array.from({length:10},(_,j)=>j)};
 return {r,actor,state:{identity30:r.identity30,laneChangeBasis:r.basis,roadStyles:[{width:r.width}],pathProfiles:[null,null,{styleIndex:0}]},p:{getCommon:id=>{assert.equal(id,7);return {maxSpeed:r.maxSpeed};}}};
}
const snapshot=actor=>({flags:actor.flags,laneBytes:actor.laneBytes,field198:actor.field198,curve:actor.laneChangeCurve,samples:actor.laneChangeSamples});
test('separate lane curve and ten samples match 384 original complete unhooked executions',()=>{
 for(const[index,row]of fixture.cases.entries()){const v=setup(row.input);nativeBuildCarLaneChangeCurve(v.state,v.actor,7,2,v.p);assert.deepEqual(snapshot(v.actor),row.curve,`original lane cubic ${index}`);}
});
test('left/right lane actions preserve signed byte clamps, both prior lanes and conditional curve construction',()=>{
 for(const[index,row]of fixture.cases.entries()){const v=setup(row.input);nativeBeginCarLaneChange(v.state,v.actor,7,2,v.r.right,v.p);assert.deepEqual(snapshot(v.actor),row.action,`original lane action ${index}`);}
});
test('lane-change basis is required instead of filling uncaptured mutable vectors with guessed values',()=>{
 const v=setup(fixture.cases[0].input);delete v.state.laneChangeBasis;assert.throws(()=>nativeBuildCarLaneChangeCurve(v.state,v.actor,7,2,v.p),/inputs required/);
});
test('128 complete original eight-step motion/pose sequences keep actual lane interpolation, heading and completion',()=>{
 assert.equal(fixture.frames.length,128);let completed=0;
 for(const[index,row]of fixture.frames.entries()){
  const v=setup(row.input),r=v.r,actor=v.actor;nativeBeginCarLaneChange(v.state,actor,7,2,r.right,v.p);
  Object.assign(actor,{acceleration:2,targetSpeed:r.currentSpeed,speedChange:0,stopCountdown:1000,stoppedTime:0,angle194:0,laneBias:.5});
  const common={elapsed:0,lifetime:100000,position:[11,22,33],direction:[1,0,0]},bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);};
  const primary=Array.from({length:3},()=>({samples:Array.from({length:10},(_,j)=>10000*(j+1)),queues:[[],[]]}));
  primary[2].pose={controls:[[0,0,0],[33333,0,0],[66667,0,0],[100000,0,0]],leftHandTraffic:r.leftHandTraffic,laneWidth:r.width,laneOffset:-4.5,stoppedTimeLimit:1000,orientationReference:[0,0,1],verticalFallback:[1,0,0]};
  primary[2].queues[r.direction].push([bits(.2),bits(.2),bits(1.5),bits(1.5),7]);const record=nativeCarQueueRecordView(primary[2].queues[r.direction][0]);
  const frame={primary,secondary:[],getAgent:()=>actor,getCommon:()=>common,context:{},prepare(){},retirement:{attempts(){throw Error('Moving lane-change state must not retire');},drawIndex(){throw Error('No retirement draw');},removeAgent(){throw Error('No actor removal');}}};
  for(const[step,expected]of row.steps.entries()){
   nativeVehicleStepRoadFrame(frame,r.delta);
   const actual={flags:actor.flags,field198:actor.field198,angle194:actor.angle194,laneBytes:actor.laneBytes,record:[record.previousParameter,record.nextParameter,record.previousLane,record.nextLane,record.agentId],position:common.position,direction:common.direction,elapsed:common.elapsed,currentSpeed:actor.currentSpeed,stopCountdown:actor.stopCountdown,stoppedTime:actor.stoppedTime};
   assert.deepEqual(actual,expected,`original lane motion/pose ${index}/${step}`);
  }
  if(!(actor.flags&0x3000))completed++;
 }
 assert.ok(completed>0,'sequences include completed lane changes');
});
