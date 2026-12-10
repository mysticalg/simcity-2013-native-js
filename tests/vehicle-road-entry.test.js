import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBindCarActorViews} from '../src/car-actor-views.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {nativeVehicleStepRoadRecord} from '../src/vehicle-road-record-step.js';
import {nativeVehicleStepRoadFrame} from '../src/vehicle-road-frame.js';
import {nativeVehicleRoadEntryTravel} from '../src/vehicle-lane-motion.js';
import {nativeVehicleCommitRoadPoses} from '../src/vehicle-pose-commit.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-road-entry.json',import.meta.url)));
function pack(record){const v=new DataView(new ArrayBuffer(20));for(const [i,key]of ['previousParameter','nextParameter','previousLane','nextLane'].entries())v.setFloat32(i*4,record[key],true);v.setInt32(16,record.agentId,true);return Array.from({length:5},(_,i)=>v.getUint32(i*4,true));}
function setup(input){
 const r=structuredClone(input),calls=[],agent=nativeBindCarActorViews({field58:0,flags:r.flags,field194:0,field1a4:17,field17c:r.entryParameter,field178:r.field178,attribute34:r.acceleration,currentSpeed:r.currentSpeed,targetSpeed:r.targetSpeed,speedChange:r.speedChange,stopCountdown:r.stopCountdown,stoppedTime:r.stoppedTime,laneBias:r.laneBias,laneBytes:[r.lane,r.lane,r.lane],curve:r.curve,curveSamples:r.curveSamples,reservations:[],rows:Array.from({length:12},(_,i)=>[i===0?0:i===1?r.targetPath*2|r.targetDirection:-1,3,0])});
 const common={elapsed:r.elapsed,lifetime:r.lifetime,queueIdentity:0,position:[11,22,33],direction:[1,0,0]},primary=r.roadSamples.map((samples,path)=>({samples,queues:[[],[]],pose:{controls:r.roadCurves[path],handlerIdentity:0x54abdf8c,leftHandTraffic:r.leftHandTraffic,laneWidth:3,laneOffset:-4.5,stoppedTimeLimit:r.stoppedTimeLimit,orientationReference:[0,0,1],verticalFallback:[1,0,0]}}));primary[0].queues[0].push(r.record);
 const getAgent=id=>{assert.equal(id,7);calls.push(['actor',id]);return agent;},getCommon=id=>{assert.equal(id,7);return common;};
 const roadEntry={sampleTable:path=>primary[path].samples,releaseCurve(){throw Error('Entry flag17 does not release flag10 geometry');},chooseLane(){throw Error('Entry flag17 preserves its selected lane');},shiftRoute:(car,record,path,direction)=>{assert.equal(car,agent);calls.push(['shift',path,direction]);},advanceFurther:(state,path,direction,overflow)=>calls.push(['further',path,direction,overflow]),getCommon,exitSpecial:(car,value)=>{assert.equal(car,agent);assert.equal(value,common);calls.push(['release']);agent.reservations.length=0;},initRoute:(car,value,record,path,direction,flag)=>{assert.equal(car,agent);assert.equal(value,common);calls.push(['initialize',path,direction,flag]);return false;},enqueue:(path,direction,record,car)=>{assert.equal(car,agent);const copy=pack(record);calls.push(['enqueue',path,direction,[...copy]]);if(r.enqueue)primary[path].queues[direction].push(copy);return r.enqueue;}};
 const frame={primary,secondary:[],getAgent,getCommon,context:{roadEntry},prepare(){},retirement:{attempts:()=>1,drawIndex:()=>0,removeAgent:()=>false}};
 const snapshot=()=>({flags:agent.flags,currentSpeed:agent.currentSpeed,stopCountdown:agent.stopCountdown,stoppedTime:agent.stoppedTime,field178:agent.field178,angle194:agent.angle194,angle1a4:agent.angle1a4,elapsed:common.elapsed,queueIdentity:common.queueIdentity,position:common.position,direction:common.direction,queues:primary.map(road=>road.queues)});
 return {r,calls,agent,common,frame,snapshot};
}
test('entry movement and complete curve handoff match 192 complete original road-body executions',()=>{
 assert.equal(fixture.cases.length,192);
 for(const [index,row]of fixture.cases.entries()){
  const {r,calls,agent,common,frame,snapshot}=setup(row.input),record=nativeCarQueueRecordView(frame.primary[0].queues[0][0]);
  if(record.agentId>=0&&record.previousParameter===record.nextParameter){frame.getAgent(record.agentId);nativeVehicleStepRoadRecord({agent,common,record},0,0,frame.primary[0].samples,r.delta,frame.context);}
  assert.deepEqual({state:snapshot(),calls},row.step,`original entry movement ${index}`);
 }
});
test('entry curves feed existing all-road movement/pose phases without a second movement or extra lane offset',()=>{
 let handoffs=0,changed=0;
 for(const [index,row]of fixture.cases.entries()){
  const {r,calls,frame,snapshot}=setup(row.input),results=nativeVehicleStepRoadFrame(frame,r.delta).map(({path,direction,result})=>({path,direction,result}));
  assert.deepEqual({state:snapshot(),calls,results},row.frame,`original entry frame ${index}`);
  handoffs+=calls.filter(call=>call[0]==='enqueue').length;if(snapshot().position.some((n,i)=>n!==[11,22,33][i]))changed++;
 }
 assert.equal(handoffs,22);assert.ok(changed>150);
});
test('unsupported entry lifecycle/pose branches remain explicit instead of silently removing their flags',()=>{
 const {r,agent,frame}=setup(fixture.cases[1].input),base={...agent,acceleration:agent.acceleration,elapsed:r.elapsed,lifetime:r.lifetime,delta:r.delta};
 assert.throws(()=>nativeVehicleRoadEntryTravel({...base,flags:0}),/entry lifecycle/);
 assert.throws(()=>nativeVehicleRoadEntryTravel({...base,currentSpeed:0,targetSpeed:0,flags:0x20000|16|1}),/stopping\/arrival/);
 assert.throws(()=>nativeVehicleRoadEntryTravel({...base,flags:0x20000,elapsed:200000}),/expiry/);
 const pose={...frame.primary[0].pose,direction:0,records:[nativeCarQueueRecordView(r.record)],getAgent:()=>agent,getCommon:frame.getCommon};
 assert.throws(()=>nativeVehicleCommitRoadPoses({...pose,handlerIdentity:0xcad37bd0}),/non-drone/);
 delete pose.handlerIdentity;assert.throws(()=>nativeVehicleCommitRoadPoses(pose),/non-drone/);
});
