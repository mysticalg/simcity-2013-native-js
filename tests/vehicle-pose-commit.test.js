import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleCommitRoadPoses} from '../src/vehicle-pose-commit.js';
import {nativeVehicleLaneMotion} from '../src/vehicle-lane-motion.js';
import {nativeVehicleStepRoadQueue} from '../src/vehicle-road-step.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-pose-commit.json',import.meta.url)));
test('264 complete original ordinary-road pose queues match world coordinates, orientation, lateral offsets and committed cursors',()=>{
  assert.equal(source.cases.length,264);
  for(const [i,row]of source.cases.entries()){
    const state=structuredClone(row.input),lookups=[],common=state.agents.map(agent=>({position:agent.position,direction:agent.direction}));
    for(const agent of state.agents)agent.angle194=0;
    const retained=common.map(record=>[record.position,record.direction]);
    const result=nativeVehicleCommitRoadPoses({...state,getAgent(id){lookups.push(id);return state.agents[id];},getCommon(id){return common[id];}});
    for(let j=0;j<common.length;j++){assert.equal(common[j].position,retained[j][0]);assert.equal(common[j].direction,retained[j][1]);}
    const actual={result,records:state.records,agents:state.agents.map((agent,id)=>({...common[id],angle1a4:agent.angle1a4})),lookups};
    assert.deepEqual(actual,row.expected,`native pose ${i}`);
  }
});
test('128 four-frame original lane/pose compositions commit moving world positions and retain exact subsequent state',()=>{
  assert.equal(source.composed.length,128);let moved=0;
  for(const sequence of source.composed){
    const state=structuredClone(sequence.steps[0].input),agent=state.agents[0],record=state.records[0],motion={...sequence.steps[0].motion},common={position:agent.position,direction:agent.direction};agent.angle194=0;
    for(const step of sequence.steps){
      const before=[...common.position],next=nativeVehicleLaneMotion({...motion,flags:agent.flags,stoppedTime:agent.stoppedTime,parameter:record.previousParameter,direction:state.direction});
      record.nextParameter=next.nextParameter;agent.stoppedTime=next.stoppedTime;motion.currentSpeed=next.currentSpeed;motion.elapsed=next.elapsed;motion.stopCountdown=next.stopCountdown;
      const result=nativeVehicleCommitRoadPoses({...state,getAgent:()=>agent,getCommon:()=>common});
      assert.deepEqual({result,records:state.records,agents:[{...common,angle1a4:agent.angle1a4}],lookups:[0,0],motion:{flags:next.flags,currentSpeed:next.currentSpeed,elapsed:next.elapsed,stopCountdown:next.stopCountdown,stoppedTime:next.stoppedTime}},step.expected);
      if(common.position.some((n,i)=>n!==before[i]))moved++;
    }
  }
  assert.ok(moved>400,`${moved} changed poses`);
});
test('the runtime road-queue step composes all 512 original movement/pose frames with persistent agent/common state',()=>{
  for(const sequence of source.composed){
    const first=sequence.steps[0],state=structuredClone(first.input),agent=state.agents[0],motion=first.motion;
    Object.assign(agent,{angle194:0,currentSpeed:motion.currentSpeed,targetSpeed:motion.targetSpeed,speedChange:motion.speedChange,acceleration:motion.acceleration,stopCountdown:motion.stopCountdown});
    const common={position:agent.position,direction:agent.direction,elapsed:motion.elapsed,lifetime:motion.lifetime};
    for(const step of sequence.steps){
      const lookups=[],result=nativeVehicleStepRoadQueue({...state,samples:motion.samples,getAgent(id){lookups.push(id);return agent;},getCommon:()=>common},motion.delta);
      assert.deepEqual({result,records:state.records,agents:[{position:common.position,direction:common.direction,angle1a4:agent.angle1a4}],lookups,motion:{flags:agent.flags,currentSpeed:agent.currentSpeed,elapsed:common.elapsed,stopCountdown:agent.stopCountdown,stoppedTime:agent.stoppedTime}},step.expected);
    }
  }
});
test('pending lane cursors commit their existing pose without integrating another movement step',()=>{
  const input=structuredClone(source.composed[0].steps[0].input),agent=input.agents[0];agent.angle194=0;input.records[0].nextParameter=.6;
  const common={position:agent.position,direction:agent.direction,elapsed:17,lifetime:100},lookups=[];
  const result=nativeVehicleStepRoadQueue({...input,getAgent(id){lookups.push(id);return agent;},getCommon:()=>common},.1);
  assert.equal(typeof result,'boolean');assert.deepEqual(lookups,[0]);assert.equal(common.elapsed,17);assert.equal(input.records[0].previousParameter,Math.fround(.6));
  assert.throws(()=>nativeVehicleStepRoadQueue(input,-1),/queue.*delta/);
  agent.flags=1<<10;
  assert.throws(()=>nativeVehicleCommitRoadPoses({...input,getAgent:()=>agent,getCommon:()=>common}),/ordinary-road/);
});
