import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {createFreshNativeRegionalUnit} from '../src/native-regional-creation.js';
import {nativeSpawnUnitTransform} from '../src/unit-spawn-transform.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),definitions=json('assets/rules/regional-population.json'),clock=json('assets/rules/clock.json'),selected=json('assets/rules/city-global-resources.json');
function make(){
 const site=selected.sites.find(site=>site.key==='CapeTrinity:1027'),city=new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)}}),hidden=new NativeHiddenUnits(definitions,city.nativeUnits.pool,site.key,clock).initializeBootstrap(),core={word17a0:16,busy:0,handlers:[{}]},trace=[];
 const owners={beforeCreation:[record=>trace.push(['before',record.uid,core.busy])],afterCreation:[record=>trace.push(['after',record.uid,core.busy])],journalCreated:record=>trace.push(['journal',record.uid,core.busy]),registerHandlers:record=>trace.push(['handlers',record.uid,core.busy]),publishSpatial:record=>trace.push(['spatial',record.uid,core.busy]),afterPlacement:record=>trace.push(['placement',record.uid,core.busy])};
 const marker=[...hidden.records.values()][0];return{city,hidden,core,owners,trace,transform:nativeSpawnUnitTransform(marker.transform,[-1,0,0],5,[-1024,-1024,-1024,-1008,-1008,1024])};
}
//The normalized coordinate pair below is an explicit controlled owner input;
//these tests do not substitute it for the original reset-template capture.
const create=(state,definition='unit-a9c0518d')=>createFreshNativeRegionalUnit({...state,definition,creationTick:16,initialNormalizedPosition:[111,222]});

test('fresh regional creation owns actual City globals and initializes alternating immigration source state through every OnCreate rule',()=>{
 const state=make(),initialUid=state.hidden.nextUid,global=state.city.nativeGlobals.bins,first=create(state);
 assert.equal(first.ok,true);assert.equal(first.record.uid,initialUid);assert.equal(first.record.root.runtime.reference.slot,25);assert.equal(first.record.root.runtime.reference.stamp,1);assert.equal(first.record.root.runtime.phase,'created');assert.equal(first.record.root.localFlags,1n<<21n);
 assert.deepEqual(first.programs[0].trace.map(row=>row.id),['963f982f','d39fc7df','a271a8b0','ed0d3da8']);
 assert.equal(first.record.root.local.get(0xa7f15ae3).amount,1);assert.equal(global.get(0xa7f15ae3).amount,1);
 const second=create(state);assert.equal(second.record.root.local.get(0xa7f15ae3).amount,0);assert.equal(global.get(0xa7f15ae3).amount,2);assert.equal(second.record.uid,initialUid+1);assert.equal(state.hidden.nextUid,initialUid+2);
 assert.deepEqual(state.trace.slice(0,6),[['before',0,1],['journal',0,0],['handlers',initialUid,0],['spatial',initialUid,0],['after',initialUid,1],['placement',initialUid,0]]);
 assert.deepEqual(first.record.root.local.get(0xa9ecede4),{amount:0,capacity:100});assert.equal(global.get(0x9c124fc1).amount,30);
});

test('the paired original regional target creates without inventing resource or creation rules',()=>{
 const state=make(),before=state.city.nativeGlobals.snapshot(),result=create(state,'unit-0bae5713');assert.equal(result.ok,true);assert.equal(result.record.root.local.bins.size,2);assert.deepEqual(result.record.root.local.get(0xa9ecede4),{amount:0,capacity:100});assert.deepEqual(result.record.root.local.get(0x0c763aec),{amount:0,capacity:10000});assert.equal(result.record.root.localFlags,0n);assert.deepEqual(result.programs,[]);assert.deepEqual(state.city.nativeGlobals.snapshot(),before);
});

test('missing creation consumers, busy observers and invalid fresh transforms preserve City resources and references',()=>{
 for(const mode of ['consumer','busy','transform']){
  const state=make(),pool=state.hidden.pool.snapshot(),global=state.city.nativeGlobals.snapshot(),hidden=state.hidden.snapshot();
  if(mode==='consumer'){delete state.owners.publishSpatial;assert.throws(()=>create(state),/consumers/);}
  if(mode==='busy'){state.core.busy=1;assert.equal(create(state).result,-1);}
  if(mode==='transform'){state.transform.position[0]=NaN;assert.throws(()=>create(state),/transform/);}
  assert.deepEqual(state.hidden.pool.snapshot(),pool);assert.deepEqual(state.hidden.snapshot(),hidden);assert.deepEqual(state.city.nativeGlobals.snapshot(),global);assert.deepEqual(state.trace,[]);
 }
});
