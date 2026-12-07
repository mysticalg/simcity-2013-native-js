import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePlanCarRoadQueue,nativePlanCarRoadStorage,nativeTryCarRoadLaneChange} from '../src/vehicle-road-planning.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-planning.json',import.meta.url))),MAX=Math.fround(3.4028234663852886e38);
function setup(input){
 const r=structuredClone(input),calls=[],actors=r.actors,common=r.common,idFor=actor=>Number(Object.keys(actors).find(key=>actors[key]===actor));
 const lane=actor=>actor.laneBytes[2]<<24>>24,h=actor=>r.helpers[idFor(actor)];
 const acquire=actor=>{actor.reservations=[{key:100+idFor(actor),encodedPath:0,amount:1}];};
 const p={getActor(id){calls.push(['actor',id]);return actors[id];},getCommon:id=>common[id],
  clearStalledCar(actor){const id=idFor(actor);calls.push(['clearStalled',id]);actor.flags=(actor.flags^h(actor).clearXor)>>>0;},
  roadObstruction(record,actor,lane,path,direction,output){assert.equal(record.agentId,idFor(actor));calls.push(['road',idFor(actor),lane,path,direction]);output.value=8;return h(actor).obstruction;},
  followingObstruction(record,actor,ahead,id,parameter,path,direction,output){assert.equal(ahead,actors[id]);calls.push(['following',idFor(actor),id,parameter,path,direction]);output.value=8;return h(actor).obstruction;},
  specialStop(record,actor,path,direction,flag){calls.push(['special',idFor(actor),path,direction,flag]);return h(actor).special;},
  reservationActive(actor,value,record,path,direction){assert.equal(value,common[idFor(actor)]);calls.push(['reservation',idFor(actor),path,direction]);return h(actor).reservationActive;},
  destinationDistance(record,actor,value,path,direction){assert.equal(value,common[idFor(actor)]);calls.push(['destination',idFor(actor),path,direction]);if(h(actor).destination!==MAX)acquire(actor);return h(actor).destination;},
  tryChangeLane(record,actor,next,path,direction,scratch){const id=idFor(actor);calls.push(['change',id,next,path,direction,scratch.map(row=>({...row,actor:row.actor===null?null:idFor(row.actor)}))]);const result=next<lane(actor)?h(actor).left:h(actor).right;if(h(actor).mutateScratch){scratch[0].limit=.125;actor.controlByte^=32;}return result;},
  beginLeftLaneChange(actor,id,path){calls.push(['left',id,path]);actor.laneBytes[0]=actor.laneBytes[2];actor.laneBytes[2]--;actor.flags=(actor.flags|h(actor).changeOr)>>>0;},
  beginRightLaneChange(actor,id,path){calls.push(['right',id,path]);actor.laneBytes[0]=actor.laneBytes[2];actor.laneBytes[2]++;actor.flags=(actor.flags|h(actor).changeOr)>>>0;},
  reservationTarget(key){calls.push(['target',key]);return {key,sinkIndex:key-100+3,unitIndex:key-100+40};},
  targetHasPath(unit,sink,flag){const id=unit-40;assert.equal(sink,id+3);calls.push(['hasPath',unit,sink,flag]);if(r.helpers[id].mutateThreshold)actors[id].field164=0;return r.helpers[id].mode===0;},
  targetMode4d0(target){calls.push(['mode4d0',target.key]);return r.helpers[target.key-100].mode===1;},targetMode470(target){calls.push(['mode470',target.key]);return r.helpers[target.key-100].mode===2;},
  sinkForIndex(index){calls.push(['sink',index]);return {index};},sinkMode5c0(sink){calls.push(['mode5c0',sink.index]);return r.helpers[sink.index-3].mode===3;},sinkMode580(sink){calls.push(['mode580',sink.index]);return r.helpers[sink.index-3].mode===4;},
  transactionTargetUnit(id){calls.push(['targetUnit',id]);return r.helpers[id].unitIndex;},unitSpawnPoints(unit){calls.push(['unitSpawnPoints',unit]);return r.helpers[unit-30].spawnView?{unit}:null;},queryPlanSpawn(points,sink){calls.push(['querySpawn',points.unit,sink.index]);return r.helpers[points.unit-30].spawn;},
  lookahead(record,actor){const id=idFor(actor),value=h(actor);calls.push(['lookahead',id,actor.flags,actor.targetSpeed,actor.speedChange,actor.stopDistance174,actor.field1c0]);if(value.mutateLookahead){actor.flags=(actor.flags^1)>>>0;common[id].maxSpeed=7;actor.field190=3;}return {distance:value.lookDistance,speed:value.lookSpeed};}
 };
 p.crossRoadBlocker=(id,path,direction,lane,distance,budget,fromSelf)=>{calls.push(['cross',id,path,direction,lane,distance,budget.value,fromSelf]);budget.value=17;return r.helpers[id].behind;};
 return {r,actors,common,calls,p,state:{delta:r.delta,laneIntervals:[r.bounds],primary:[{samples:r.laneSamples}]}};
}
function execute(input,raw=false){const v=setup(input);if(raw){const bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);},rows=v.r.records.map(record=>[...['previousParameter','nextParameter','previousLane','nextLane'].map(key=>bits(record[key])),record.agentId>>>0]);nativePlanCarRoadStorage(v.state,rows,0,v.r.direction,v.r.laneCount,v.p);}else nativePlanCarRoadQueue(v.state,v.r.records,0,v.r.direction,v.r.laneCount,v.p);return {actors:v.actors,common:v.common,calls:v.calls};}

test('complete public-road planning matches 512 original queue executions including helper mutations and strict precedence',()=>{
 assert.equal(source.routine,'00735300');assert.equal(source.cases.length,512);
 for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original road planning ${index}`);
});
test('raw road storage observes the same native planning effects without copying actor or common state',()=>{for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input,true),row.expected,`raw native road planning ${index}`);});
test('missing real obstruction owners fail instead of producing a clear-road or decorative speed plan',()=>{
 const row=source.cases.find(row=>row.expected.calls.some(call=>call[0]==='road')),v=setup(row.input);delete v.p.roadObstruction;assert.throws(()=>nativePlanCarRoadQueue(v.state,v.r.records,0,v.r.direction,v.r.laneCount,v.p),/road planning consumer required: roadObstruction/);
});
test('native lane-change admission matches 256 full original calls and preserves the separate local blocker output',()=>{
 assert.equal(source.laneChangeRoutine,'00731dc0');assert.equal(source.laneCases.length,256);
 for(const[index,row]of source.laneCases.entries()){const v=setup(row.input),scratch=v.r.scratch.map(entry=>({...entry,actor:entry.actor===null?null:v.actors[entry.actor]})),result=nativeTryCarRoadLaneChange(v.state,v.r.records[0],v.actors[0],v.r.nextLane,0,v.r.direction,scratch,v.p);assert.deepEqual({result,state:{actors:v.actors,common:v.common,calls:v.calls}},row.expected,`original lane-change query ${index}`);}
});
