import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleStepRoadFrame} from '../src/vehicle-road-frame.js';
import {nativeLaneCurveSamples} from '../src/lane-distance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-pose-commit.json',import.meta.url)));
const keys=['previousParameter','nextParameter','previousLane','nextLane'];
function pack(record){const view=new DataView(new ArrayBuffer(20));keys.forEach((k,i)=>view.setFloat32(i*4,record[k],true));view.setInt32(16,record.agentId,true);return Array.from({length:5},(_,i)=>view.getUint32(i*4,true));}
function unpack(words){const view=new DataView(new ArrayBuffer(20));words.forEach((n,i)=>view.setUint32(i*4,n,true));return {...Object.fromEntries(keys.map((k,i)=>[k,view.getFloat32(i*4,true)])),agentId:view.getInt32(16,true)};}
const retirement={attempts:()=>1,drawIndex:()=>0,removeAgent:()=>false};

test('raw frame queue ownership retains all 512 captured original movement and pose results',()=>{
 for(const sequence of fixture.composed){
  const state=structuredClone(sequence.steps[0].input),agent=state.agents[0],motion=sequence.steps[0].motion;
  Object.assign(agent,motion,{angle194:0});
  const common={position:agent.position,direction:agent.direction,elapsed:motion.elapsed,lifetime:motion.lifetime};
  const records=[pack(state.records[0])],road={queues:[[],[]],samples:motion.samples,pose:state};road.queues[state.direction]=records;
  for(const step of sequence.steps){
   const result=nativeVehicleStepRoadFrame({primary:[road],secondary:[],getAgent:()=>agent,getCommon:()=>common,context:{},prepare(){},retirement},step.motion.delta);
   assert.deepEqual(unpack(records[0]),step.expected.records[0]);
   assert.deepEqual(common.position,step.expected.agents[0].position);
   assert.deepEqual(common.direction,step.expected.agents[0].direction);
   assert.equal(common.elapsed,step.expected.motion.elapsed);
   assert.equal(agent.currentSpeed,step.expected.motion.currentSpeed);
   assert.equal(result[0].result,step.expected.result);
  }
 }
});

test('transfers to earlier and later road queues move once, commit at destination, and clean source next frame',()=>{
 for(const [source,target] of [[0,1],[1,0]]){
  const roads=[0,1].map(path=>{
   const controls=[[path*100,0,0],[path*100+33,0,0],[path*100+67,0,0],[path*100+100,0,0]];
   return {queues:[[],[]],samples:nativeLaneCurveSamples(controls),pose:{controls,leftHandTraffic:false,laneWidth:3,laneOffset:0,stoppedTimeLimit:5,orientationReference:[0,0,1],verticalFallback:[1,0,0]}};
  });
  const agent={flags:0,currentSpeed:10,targetSpeed:10,speedChange:1,acceleration:1,stopCountdown:5,stoppedTime:0,angle194:0,cachedRoute:[source*2,target*2,...Array(10).fill(-1)]};
  const common={elapsed:0,lifetime:100,position:[-1,-1,-1],direction:[0,0,0]};
  roads[source].queues[0].push(pack({previousParameter:.99,nextParameter:.99,previousLane:0,nextLane:0,agentId:0}));
  const context={routePathAt:(a,id,i)=>a.cachedRoute[i],pathLength:()=>100,requiresCurveTransition:()=>false,curveTransition(){throw Error('Unexpected special transition');},sampleTable:path=>roads[path].samples,shiftRoute(){},enqueue(path,direction,record){roads[path].queues[direction].push(pack(record));return true;}};
  const frame={primary:roads,secondary:[],getAgent:()=>agent,getCommon:()=>common,context,prepare(){},retirement};
  nativeVehicleStepRoadFrame(frame,.2);
  assert.equal(common.elapsed,Math.fround(.2),'no second movement on insertion into a later queue');
  assert.equal(common.queueIdentity,target*2);
  assert.equal(unpack(roads[source].queues[0][0]).agentId,-1);
  assert.equal(roads[target].queues[0].length,1);
  const destination=unpack(roads[target].queues[0][0]);
  assert.equal(destination.previousParameter,destination.nextParameter);
  assert.ok(common.position[0]>target*100&&common.position[0]<target*100+3);
  let prepared=false;frame.prepare=()=>{prepared=true;assert.equal(roads[source].queues[0].length,0);};
  nativeVehicleStepRoadFrame(frame,.2);assert.ok(prepared);assert.equal(common.elapsed,Math.fround(.4));
 }
});

test('secondary pose results never trigger primary retirement; rejected storage does not partially compact',()=>{
 const state=structuredClone(fixture.composed[0].steps[0].input),motion=fixture.composed[0].steps[0].motion;
 const agent={...state.agents[0],...motion,flags:2,angle194:0};
 const common={elapsed:0,lifetime:100,position:[0,0,0],direction:[0,0,0]};
 const road={queues:[[],[]],samples:motion.samples,pose:state};road.queues[state.direction]=[pack(state.records[0])];
 const frame={primary:[],secondary:[road],getAgent:()=>agent,getCommon:()=>common,context:{},prepare(){},retirement:{attempts(){throw Error('Secondary retirement');},drawIndex:()=>0,removeAgent:()=>true}};
 assert.equal(nativeVehicleStepRoadFrame(frame,0)[0].result,true);
 const marked=[[0,0,0,0,0xffffffff]],bad=[[1,2]];
 frame.primary=[{queues:[marked,bad]}];const before=structuredClone(marked);
 assert.throws(()=>nativeVehicleStepRoadFrame(frame,0),/five-word/);assert.deepEqual(marked,before);
});

test('primary retirement uses the native zero-to-one attempt rule and defers marker deletion',()=>{
 const state=structuredClone(fixture.composed[0].steps[0].input),motion=fixture.composed[0].steps[0].motion;
 const agent={...state.agents[0],...motion,flags:2,angle194:0};
 const common={elapsed:0,lifetime:100,position:[0,0,0],direction:[0,0,0]};
 const road={queues:[[],[]],samples:motion.samples,pose:state};road.queues[state.direction]=[pack(state.records[0])];
 let draws=0,removed=0;
 const frame={primary:[road],secondary:[],getAgent:()=>agent,getCommon:()=>common,context:{},prepare(){},retirement:{attempts:()=>0,drawIndex(limit){assert.equal(limit,1);draws++;return 0;},removeAgent(id){assert.equal(id,state.records[0].agentId);removed++;return true;}}};
 assert.equal(nativeVehicleStepRoadFrame(frame,0)[0].removed,1);
 assert.equal(draws,1);assert.equal(removed,1);
 assert.equal(road.queues[state.direction].length,1);
 assert.equal(road.queues[state.direction][0][4],0xffffffff);
 assert.deepEqual(nativeVehicleStepRoadFrame(frame,0),[]);
 assert.equal(road.queues[state.direction].length,0);
});
