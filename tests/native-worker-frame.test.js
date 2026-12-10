import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeWorkerWorld} from '../src/native-worker-world.js';

const read=name=>JSON.parse(readFileSync(new URL('./fixtures/'+name,import.meta.url)));
const frames=read('native-transport-handler-frame.json');
const schedules=read('native-vehicle-steps.json');

function scenario(row){
 const world=Object.create(NativeWorkerWorld.prototype);
 world.handler={active:row.pending.slice()};
 world.movement={movement:{}};
 const trace=[];
 let mutated=false;
 world.owners={transactionUnitIndex(id,offset){assert.equal(offset,16);return row.units[id];}};
 world.admit=(id,unit)=>{
  trace.push(['admit',id,unit]);
  if(row.mutate&&!mutated){mutated=true;world.handler.active[1]=-1;world.handler.active.push(7);}
 };
 const frame={
  state:{registryRevision:row.registryRevision,maskRefreshPending:row.maskRefreshPending},
  time:{currentDelta:0,previousDelta:0},
  privateSourcesDirty:()=>row.privateDirty,
  refreshPrivateSources:()=>trace.push(['refreshPrivateSources']),
  routeRegistryRevision:()=>row.nextRegistryRevision,
  refreshRouteContexts:()=>trace.push(['refreshRouteContexts']),
  refreshMasks:()=>trace.push(['refreshMasks']),
  processContextChanges:()=>trace.push(['processContextChanges']),
  prepareMovement:()=>trace.push(['prepareMovement']),
  afterMove:()=>trace.push(['afterMove']),
 };
 return {world,frame,trace};
}

test('worker-world update preserves all 64 captured common-handler admission and refresh sequences',()=>{
 assert.equal(frames.cases.length,64);
 for(const row of frames.cases){
  const {world,frame,trace}=scenario(row);
  world.step=()=>{};
  const result=world.update(row.delta,frame);
  assert.deepEqual(trace.filter(event=>event[0]!=='prepareMovement'),row.trace.filter(event=>event[0]!=='move'));
  assert.equal(world.handler.active.length,row.pendingCount);
  assert.equal(frame.state.active,world.handler.active);
  assert.equal(result.pendingVisited,row.trace.filter(event=>event[0]==='admit').length);
 }
});

test('worker-world movement uses captured native substeps and carries both source delta fields',()=>{
 const template=frames.cases.find(row=>!row.pending.length);
 assert.ok(template);
 for(const row of schedules.cases){
  const {world,frame,trace}=scenario(template);
  frame.time=structuredClone(row.initial);
  const steps=[];
  world.step=delta=>{
   assert.equal(delta,frame.time.currentDelta);
   assert.equal(world.movement.movement.previousDelta,frame.time.previousDelta);
   steps.push({...frame.time});
  };
  const result=world.update(row.delta,frame);
  assert.deepEqual(steps,row.expected.steps);
  assert.deepEqual(frame.time,{currentDelta:row.expected.currentDelta,previousDelta:row.expected.previousDelta});
  assert.equal(result.substeps,row.expected.steps.length);
  assert.equal(trace.filter(event=>event[0]==='prepareMovement').length,row.expected.prepareCount);
 }
});

test('invalid timing fails before pending starts or the persisted clock can change',()=>{
 const row=frames.cases.find(row=>row.pending.length);
 const {world,frame,trace}=scenario(row),pending=[...world.handler.active],time={...frame.time};
 assert.throws(()=>world.update(Number.NaN,frame),/time/);
 assert.deepEqual(world.handler.active,pending);
 assert.deepEqual(frame.time,time);
 assert.deepEqual(trace,[]);
});
