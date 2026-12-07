import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeTransportActorAttributes,nativeInitializeCarSink} from '../src/car-actor-initialization.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-actor-initialization.json',import.meta.url)));

test('base actor attributes match 108 complete original executions, including reference rejection and the native clamp',()=>{
 assert.equal(fixture.attributesRoutine,'0083c760');assert.equal(fixture.variationRoutine,'00c275c0');assert.equal(fixture.attributeCases.length,108);
 for(const row of fixture.attributeCases){
  const common={entryIndex:row.entry,sinkIndex:91},actor={attribute34:-9,attribute38:-8,inverse38:-7};let resets=0;
  const started=nativeInitializeTransportActorAttributes(common,row.id,{
   transactionReference:()=>({slot:row.id,stamp:row.stamp}),resolveTransactionReference:()=>row.valid?row.id:-1,
   getBaseActor:id=>{assert.equal(id,row.id);return actor;},resetBaseActor:obj=>{assert.equal(obj,actor);resets++;obj.attribute34=0;obj.attribute38=0;obj.inverse38=0;},
   shapeForEntry:index=>{assert.equal(index,row.entry);return{attribute34:row.shape.slice(0,2),attribute38:row.shape.slice(2)};}
  });
  assert.equal(started,resets!==0);assert.equal(common.sinkIndex,91);
  assert.deepEqual({...actor,reset:resets},row.expected,JSON.stringify(row));
 }
});

function setup(row){
 const actor={controlByte:row.prior},common={sinkIndex:3,entryIndex:2};
 const queries=[],resourceQueries=[],visual=[],notify=[];let sinkQueries=0;
 const properties=row.mode==='null-properties'?null:{get:key=>{queries.push(key);return row.properties[key]??null;}};
 const providers={
  sinkForIndex:index=>{assert.equal(index,3);sinkQueries++;return{identity:0x9abcdef0,properties};},
  transactionForId:id=>{assert.equal(id,7);return{bins:row.bins};},
  resourceIdentity:index=>{resourceQueries.push(index);return row.resourceIds[index];},
  registerVisual:(...args)=>visual.push(args),notifySink:(...args)=>notify.push(args)
 };
 return{actor,common,providers,result:()=>({...actor,queries,resourceQueries,sinkQueries,visual,notify})};
}

test('car sink setup matches 168 original executions through the real typed-property helpers and visual argument forwarding',()=>{
 assert.equal(fixture.sinkRoutine,'0071e650');assert.equal(fixture.flagRoutine,'0083c850');assert.equal(fixture.visualArgumentsRoutine,'0089da60');assert.equal(fixture.sinkCases.length,168);
 for(const row of fixture.sinkCases){const input=setup(row);assert.equal(nativeInitializeCarSink(input.actor,input.common,7,input.providers),input.actor);assert.deepEqual(input.result(),row.expected,JSON.stringify(row));}
});

test('missing scene or sink consumer is rejected before actor configuration',()=>{
 const input=setup(fixture.sinkCases[0]);delete input.providers.registerVisual;
 assert.throws(()=>nativeInitializeCarSink(input.actor,input.common,7,input.providers),/providers/);
 assert.deepEqual(input.actor,{controlByte:fixture.sinkCases[0].prior});
});

test('sink configuration preserves independent carried bins and does not select a destination building',()=>{
 const row=fixture.sinkCases.find(row=>row.mode==='remaining'&&row.prior===255),input=setup(row),before=structuredClone(row.bins);
 nativeInitializeCarSink(input.actor,input.common,7,input.providers);
 assert.deepEqual(row.bins,before);assert.deepEqual(input.common,{sinkIndex:3,entryIndex:2});
 assert.deepEqual(input.result().visual,[[7,2,0x9abcdef0]]);
 assert.deepEqual(input.result().notify,[[7,3]]);
});
