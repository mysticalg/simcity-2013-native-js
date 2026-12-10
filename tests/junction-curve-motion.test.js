import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBindCarActorViews} from '../src/car-actor-views.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {nativeVehicleStepRoadRecord} from '../src/vehicle-road-record-step.js';
import {nativeVehicleCommitRoadPoses} from '../src/vehicle-pose-commit.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-junction-curve-motion.json',import.meta.url)));
test('bit10 junction movement and pose, including retained lane-change flags, match1024 complete original compositions',()=>{
 assert.equal(fixture.cases.length,1024);
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),calls=[],agent=nativeBindCarActorViews({field58:0,flags:r.flags,field194:r.initialAngle194,field1a4:17,field17c:r.entryParameter,field178:r.field178,attribute34:r.acceleration,currentSpeed:r.currentSpeed,targetSpeed:r.targetSpeed,speedChange:r.speedChange,stopCountdown:r.stopCountdown,stoppedTime:r.stoppedTime,laneBias:r.laneBias,laneBytes:r.laneBytes,field198:0,laneChangeCurve:r.laneChangeCurve,laneChangeSamples:r.laneChangeSamples,curve:r.curve,curveSamples:r.curveSamples,reservations:[],rows:Array.from({length:12},(_,i)=>[i===0?0:i===1?2:-1,3,0])});
  const common={elapsed:r.elapsed,lifetime:r.lifetime,queueIdentity:0,position:[11,22,33],direction:[1,0,0]},primary=r.roadSamples.map(samples=>({samples,queues:[[],[]]}));primary[0].queues[0].push(r.record);const record=nativeCarQueueRecordView(r.record);
  const getAgent=id=>{assert.equal(id,7);calls.push(['actor',id]);return agent;},getCommon=id=>{assert.equal(id,7);return common;};
  const snapshot=()=>({flags:agent.flags,currentSpeed:agent.currentSpeed,stopCountdown:agent.stopCountdown,stoppedTime:agent.stoppedTime,field178:agent.field178,angle194:agent.angle194,angle1a4:agent.angle1a4,field198:agent.field198,laneBytes:agent.laneBytes,elapsed:common.elapsed,queueIdentity:common.queueIdentity,position:common.position,direction:common.direction,queues:primary.map(road=>road.queues)});
  if(record.agentId>=0&&record.previousParameter===record.nextParameter){getAgent(record.agentId);nativeVehicleStepRoadRecord({agent,record,common,pose:{leftHandTraffic:r.leftHandTraffic,laneWidth:r.laneWidth}},0,0,primary[0].samples,r.delta,{});}
  assert.deepEqual({state:structuredClone(snapshot()),calls:[...calls]},row.step,'junction motion'+index);
  const result=nativeVehicleCommitRoadPoses({controls:r.roadCurves[0],handlerIdentity:0x54abdf8c,leftHandTraffic:r.leftHandTraffic,laneWidth:r.laneWidth,laneOffset:-4.5,stoppedTimeLimit:r.stoppedTimeLimit,orientationReference:[0,0,1],verticalFallback:[1,0,0],direction:0,records:[record],getAgent,getCommon});
  assert.deepEqual({state:snapshot(),calls,result},row.pose,'junction pose'+index);
 }
});
