import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBindCarActorViews} from '../src/car-actor-views.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {nativeVehicleWorldFrame} from '../src/vehicle-world-frame.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-junction-curve-motion.json',import.meta.url)));
test('world frame plans both stores then moves and commits secondary curves once in original public/secondary order',()=>{
 const row=fixture.cases.find(row=>row.input.flags===0x400&&row.input.currentSpeed>0&&row.input.record[0]===row.input.record[1]&&row.input.record[4]===7&&row.pose.result===false),r=structuredClone(row.input),trace=[],actors=new Map(),commons=new Map();
 for(const id of[7,8]){
  actors.set(id,nativeBindCarActorViews({field58:0,flags:r.flags,field194:r.initialAngle194,field1a4:17,field17c:r.entryParameter,field178:r.field178,attribute34:r.acceleration,currentSpeed:r.currentSpeed,targetSpeed:r.targetSpeed,speedChange:r.speedChange,stopCountdown:r.stopCountdown,stoppedTime:r.stoppedTime,laneBias:r.laneBias,laneBytes:[r.lane,r.lane,r.lane],curve:r.curve,curveSamples:r.curveSamples,reservations:[],rows:Array.from({length:12},(_,i)=>[i===0?0:i===1?2:-1,3,0])}));
  //The genuine sinkIndex=-1 planning branch does not consult any invented
  //obstruction or destination service in this phase-order composition.
  commons.set(id,{sinkIndex:-1,maxSpeed:12,elapsed:r.elapsed,lifetime:r.lifetime,queueIdentity:0,position:[11,22,33],direction:[1,0,0]});
 }
 const pose={controls:r.roadCurves[0],handlerIdentity:0x54abdf8c,leftHandTraffic:r.leftHandTraffic,laneWidth:3,laneOffset:-4.5,stoppedTimeLimit:r.stoppedTimeLimit,orientationReference:[0,0,1],verticalFallback:[1,0,0]},primary=[{samples:r.roadSamples[0],pose,queues:[[r.record],[]]}],secondaryRecord=[...r.record.slice(0,4),8],secondary=[{queues:[[secondaryRecord],[]]}],styles=[{laneCount:2}],movement={primary,secondary,roadStyles:styles,pathProfiles:[{styleIndex:0}],laneIntervals:[{minimum:[0,0,0,0],maximum:[1,1,1,1]}],identity30:0x54abdf8c,leftHandTraffic:r.leftHandTraffic,distance2a4:3};
 const unitPathState={sourceStates:new Map(),roadStyles:styles,identity30:movement.identity30,leftHandTraffic:r.leftHandTraffic};
 const result=nativeVehicleWorldFrame({movement,unitPathState,providers:{getActor:id=>{trace.push(id);return actors.get(id);},getCommon:id=>commons.get(id),unitForIndex(){throw Error('No private Unit fixture');},isUnitPresent(){throw Error('No private Unit fixture');}},services:{beforePlanning(){trace.push('before');},afterPrivatePoses(){trace.push('after');},retirement:{attempts(){throw Error('Moving primary does not retire');},drawIndex(){throw Error('No retirement');},removeAgent(){throw Error('No retirement');}}},context:{}},r.delta);
 assert.deepEqual(trace,['before',7,8,7,8,'after']);assert.deepEqual(result,{publicPoseQueues:2,privateSources:0});
 for(const id of[7,8]){const actor=actors.get(id),common=commons.get(id);assert.equal(actor.field178,row.pose.state.field178);assert.equal(common.elapsed,row.pose.state.elapsed);assert.deepEqual(common.position,row.pose.state.position);assert.deepEqual(common.direction,row.pose.state.direction);}
 assert.equal(nativeCarQueueRecordView(secondaryRecord).previousParameter,row.pose.state.field178);
});
