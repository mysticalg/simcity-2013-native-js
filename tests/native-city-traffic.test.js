import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeCityTraffic} from '../src/native-city-traffic.js';
import {encodeSnapshot} from '../server/snapshots.js';
import {mergeSnapshot} from '../src/snapshots.js';

// Only the renderer's projection callsite is exercised here. Its module asset
// resolver reads the existing document build tag, without creating WebGL/DOM.
globalThis.document={baseURI:'https://test.invalid/',documentElement:{dataset:{build:'native-city-traffic-test'}}};
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>({ok:true,json:async()=>({})});
const {CityView}=await import('../src/renderer.js');
globalThis.fetch=originalFetch;

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const nativeUnitDefinitions={secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')};

function setup(){
 const created=[],trace=[];
 let rejectRestore=false;
 const factory=({city,state,snapshot})=>{
  if(rejectRestore)throw Error('Invalid canonical traffic snapshot');
  const pool={transactions:new Map(),queue:[]};
  const core={transactions:pool.transactions,deferred:pool.queue,
   unitState574:state.nativeUnits.pool.stamps574,unitState584:state.nativeUnits.pool.stamps584,
   word17a0:snapshot?.tick??0};
  const carWorld={core,pool,carScenes:()=>{trace.push('car-scenes');return[];}};
  const pedestrianWorld={core,pool,pedestrianScene:()=>{trace.push('pedestrian-scene');return null;}};
  const runtime=new NativeCityTraffic({city,core,pool,carWorld,pedestrianWorld,ownerState:state,
   advanceTick:()=>{trace.push('native-tick');core.word17a0++;},
   snapshot:()=>({format:1,tick:core.word17a0,transactionState:snapshot?.transactionState??{pending:[]}}),
  });
  created.push(runtime);return runtime;
 };
 const city=new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{nativeUnitDefinitions,nativeTrafficFactory:factory});
 return {city,created,trace,rejectRestore:()=>{rejectRestore=true;}};
}

test('ordinary City ticks advance its attached native coordinator exactly once and rendering reads the same actual worlds',()=>{
 const {city,trace}=setup(),runtime=city.nativeTraffic;
 assert.equal(runtime.city,city);assert.equal(runtime.core.unitState574,city.nativeUnits.pool.stamps574);
 city.tick(3);assert.equal(runtime.core.word17a0,3);assert.equal(trace.filter(event=>event==='native-tick').length,3);
 const view={cityActive:true,currentCity:city,nativeTrafficOwner:null,nativeTrafficRenderers:new Map(),
  clearNativeCars:()=>{},updateNativeCarScenes:states=>assert.deepEqual(states,[]),
  updateNativePedestrians:state=>assert.equal(state,null)};
 for(let frame=0;frame<90;frame++)CityView.prototype.updateNativeTraffic.call(view);
 assert.equal(view.nativeTrafficOwner,runtime);assert.equal(runtime.core.word17a0,3);
 assert.equal(trace.filter(event=>event==='car-scenes').length,90);
 assert.equal(trace.filter(event=>event==='pedestrian-scene').length,90);
 city.tick(0);assert.equal(runtime.core.word17a0,3);
});

test('City save, compact snapshots and restore preserve canonical traffic data and detach the old visible owner',()=>{
 const {city,created}=setup();city.tick(2);
 const old=city.nativeTraffic,saved=JSON.parse(city.serialize());
 saved.nativeTraffic.transactionState.pending.push({slot:7,stamp:19,carried:[0xc86636f4,1]});
 const complete=encodeSnapshot(saved),compact=encodeSnapshot(saved,complete.layoutKey),merged=mergeSnapshot(compact,complete);
 assert.deepEqual(merged.state.nativeTraffic,saved.nativeTraffic);
 city.restore(merged.state);
 assert.equal(created.length,2);assert.notEqual(city.nativeTraffic,old);assert.equal(old.attached,false);
 assert.deepEqual(old.carScenes(),[]);assert.equal(old.pedestrianScene(),null);
 assert.throws(()=>old.advanceTick(),/Current City/);
 assert.deepEqual(JSON.parse(city.serialize()).nativeTraffic,saved.nativeTraffic);
 city.tick();assert.equal(city.nativeTraffic.core.word17a0,3);assert.equal(old.core.word17a0,2);
 saved.nativeTraffic.transactionState.pending.length=0;
 assert.equal(JSON.parse(city.serialize()).nativeTraffic.transactionState.pending.length,1,'restore factory receives independent canonical snapshot storage');
});

test('invalid runtime restoration retains the complete live City and its current traffic owner',()=>{
 const {city,rejectRestore}=setup();city.tick();
 const before=city.serialize(),runtime=city.nativeTraffic,pool=city.nativeUnits.pool;
 rejectRestore();
 assert.throws(()=>city.restore(before),/Invalid canonical/);
 assert.equal(city.nativeTraffic,runtime);assert.equal(runtime.attached,true);assert.equal(city.nativeUnits.pool,pool);
 assert.equal(city.serialize(),before);
});

test('a native traffic save requires its factory, and a foreign core cannot attach to current City lifetime state',()=>{
 const {city}=setup(),saved=city.serialize();
 const other=new City(city.catalog,city.economyRules,{nativeUnitDefinitions}),before=other.serialize();
 assert.throws(()=>other.restore(saved),/factory is required/);assert.equal(other.serialize(),before);
 const runtime=city.nativeTraffic;
 assert.throws(()=>new NativeCityTraffic({city:other,core:runtime.core,pool:runtime.pool,carWorld:runtime.carWorld,
  advanceTick:()=>{},snapshot:()=>({})}),/shared City/);
});
