import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePrepareCarPreferredLanes} from '../src/car-preferred-lanes.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-preferred-lanes.json',import.meta.url)));
test('preferred-lane preplanning matches512whole original queues, live map cleanup, lane actions and exact scratch order',()=>{
 assert.equal(fixture.cases.length,512);
 for(const[index,row]of fixture.cases.entries()){
  const r=row.input,actors=new Map(Object.entries(r.actors).map(([id,actor])=>[Number(id),{...structuredClone(actor),rows:[[0,null,null]]}])),ids=new Map([...actors].map(([id,actor])=>[actor,id])),calls=[];
  const state={distance2a4:r.distance2a4,laneIntervals:[r.bounds],primary:[{samples:r.samples}],pathStates:[{flags:r.pathFlags}],pathProfiles:[{styleIndex:0}],roadStyles:[{laneCount:r.laneCount}]};
  const snapshot=values=>values.map(cell=>({...cell,actor:cell.actor===null?null:ids.get(cell.actor)}));
  const begin=(actor,id,path,right)=>{calls.push([right?'right':'left',id,path]);const lane=actor.laneBytes[2];actor.laneBytes=[lane,lane,Math.min(3,Math.max(0,lane+(right?1:-1)))];actor.flags=(actor.flags|(right?0x2000:0x1000))>>>0;};
  const p={getOrCreateActor:id=>{calls.push(['actor',id]);return actors.get(id);},reservationCounter:key=>{calls.push(['counter',key]);return r.counters[key]??null;},calculatePreferredLane:actor=>{const id=ids.get(actor);calls.push(['preferred',id]);actor.field1d3=r.helpers[id].desired;return r.helpers[id].hasDesired;},tryPreferredLane:(record,actor,next,path,direction,scratch)=>{const id=ids.get(actor);calls.push(['try',id,next,path,direction,snapshot(scratch)]);return r.helpers[id].tryAllowed;},beginLeftLaneChange:(actor,id,path)=>begin(actor,id,path,false),beginRightLaneChange:(actor,id,path)=>begin(actor,id,path,true),roadObstruction:(record,actor,next,path,direction,output)=>{const id=ids.get(actor);calls.push(['road',id,next,path,direction]);output.value=r.helpers[id].obstructionActor;return r.helpers[id].obstruction;},followingObstruction:(record,actor,ahead,aheadId,parameter,path,direction,output)=>{const id=ids.get(actor);calls.push(['following',id,aheadId,parameter,path,direction]);output.value=r.helpers[id].obstructionActor;return r.helpers[id].obstruction;},crossRoadBlocker:(id,path,direction,lane,at,budget,flag)=>{calls.push(['cross',id,path,direction,lane,at,budget.value,flag]);budget.value=17;return r.helpers[id].rear;}};
  nativePrepareCarPreferredLanes(state,structuredClone(r.records),0,r.direction,r.laneCount,p);
  const actual={actors:Object.fromEntries([...actors].map(([id,actor])=>[id,{flags:actor.flags,controlByte:actor.controlByte,laneBytes:actor.laneBytes,field1d3:actor.field1d3,reservations:actor.reservations}])),calls};assert.deepEqual(actual,row.expected,'native734b80 '+index);
 }
});
