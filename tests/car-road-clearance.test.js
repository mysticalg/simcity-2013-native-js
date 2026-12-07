import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarFindRoadBlocker,nativeCarFindRoadReachBlocker,nativeCarFindCrossingQueueBlocker,nativeCarCrossRoadBlocker,nativeCarNodeConnectionKind,nativeCarOutsideLaneInterval} from '../src/car-road-clearance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-road-clearance.json',import.meta.url)));
function setup(input){
 const source=structuredClone(input),actors=[],nodes=[];
 const owners=new Map(Object.entries(source.actors).map(([id,actor])=>[Number(id),{...actor,rows:[[-1,0,0],[actor.nextPath,0,0]]}]));
 const state={primary:source.primary.map((queues,path)=>({queues,samples:source.samples[path]})),secondary:source.secondary.map(queues=>({queues})),roadGraph:{...source.graph,pathLengths:source.lengths},nodeConnections:new Map(Object.entries(source.connections).map(([node,records])=>[Number(node),records]))};
 const providers={getActor(id){actors.push(id);assert.ok(owners.has(id));return owners.get(id);},connectionKind(node,path){nodes.push(node);return nativeCarNodeConnectionKind(state.nodeConnections,node,path);}};
 return {source,state,providers,actors,nodes};
}
test('all six road-entry clearance queries match 256 executions of the complete original bodies',()=>{
 assert.equal(fixture.cases.length,256);
 for(const [index,row]of fixture.cases.entries()){
  const {source,state,providers,actors,nodes}=setup(row.input),{path,direction,lane,start,end,distance,fromSelf}=source,expected=row.expected;
  const front=nativeCarFindRoadBlocker(state.primary[path].queues[direction],state.primary[path].samples,2,lane,direction,start,end,providers);
  assert.deepEqual({result:front?.agentId??-1,parameter:front?.parameter??9,extent:front?.extent??8,actors:[...actors]},expected.front,`front ${index}`);actors.length=0;
  assert.deepEqual({result:nativeCarFindRoadReachBlocker(state.primary[path].queues[direction],state.primary[path].samples,2,lane,direction,distance,fromSelf,providers),actors:[...actors]},expected.reach,`reach ${index}`);actors.length=0;
  assert.deepEqual({result:nativeCarFindCrossingQueueBlocker(state.secondary[path].queues[direction],0,direction,lane,distance,providers),actors:[...actors]},expected.crossing,`crossing ${index}`);actors.length=0;
  const budget={value:source.budget};
  assert.deepEqual({result:nativeCarCrossRoadBlocker(state,2,path,direction,lane,distance,budget,fromSelf,providers),remaining:budget.value,actors:[...actors],nodes:[...nodes]},expected.recursive,`recursive ${index}`);
  assert.equal(nativeCarNodeConnectionKind(state.nodeConnections,expected.node,path),expected.kind,`node kind ${index}`);
  assert.equal(nativeCarOutsideLaneInterval(source.intervals,path,direction,start,expected.intervalLane),expected.outside,`interval ${index}`);
 }
});
test('neighboring-road search shares its local distance budget across siblings',()=>{
 assert.equal(fixture.siblingBudgetCases.length,2);
 for(const row of fixture.siblingBudgetCases){const {source,state,providers,actors,nodes}=setup(row.input),budget={value:source.budget};assert.deepEqual({result:nativeCarCrossRoadBlocker(state,2,0,0,0,0,budget,true,providers),remaining:budget.value,actors,nodes},row.expected);}
 assert.equal(fixture.siblingBudgetCases[0].expected.result,-1);assert.equal(fixture.siblingBudgetCases[1].expected.result,3);
});
test('lane mismatch requires actual spare queue storage and preserves unordered Float comparison',()=>{
 const samples=Array.from({length:10},(_,i)=>(i+1)*10),queue={records:[[0x3f000000,0,0,0,3]],pastEndWord:0x3f000000},providers={getActor:()=>({laneBytes:[1,0,1]})};
 assert.equal(nativeCarFindRoadReachBlocker(queue,samples,2,0,0,0,false,providers),-1);
 delete queue.pastEndWord;assert.throws(()=>nativeCarFindRoadReachBlocker(queue,samples,2,0,0,0,false,providers),/past-end/);
 queue.pastEndWord=0x7fc00000;assert.equal(nativeCarFindRoadReachBlocker(queue,samples,2,0,0,0,false,providers),-1);
 assert.throws(()=>nativeCarNodeConnectionKind(undefined,0,0),/owner/);assert.equal(nativeCarNodeConnectionKind(new Map(),0,0),3);
});
