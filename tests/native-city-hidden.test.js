import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {encodeSnapshot} from '../server/snapshots.js';
import {mergeSnapshot} from '../src/snapshots.js';
import {replayCityCommand} from '../src/offline-city.js';

const json=file=>JSON.parse(readFileSync(new URL('../assets/'+file,import.meta.url)));
const catalog=json('catalog.json'),economy=json('rules/economy.json'),clock=json('rules/clock.json');
const regional=json('rules/regional-population.json');
const unitDefinitions={secondary:json('rules/secondary-units.json'),resources:json('rules/resource-init.json')};
function make(site=regional.sites[0],extra={}){
 return new City(catalog,economy,{
  clock,nativeUnitDefinitions:unitDefinitions,nativeRegionalDefinitions:regional,
  nativeGlobalBootstrap:{key:site.key},...extra,
 });
}

test('fresh cities reserve the shipped regional Unit slots before allocating city lots in every supported region',()=>{
 for(const site of regional.sites){
  const city=make(site);
  assert.equal(city.nativeHidden.pool,city.nativeUnits.pool);
  assert.deepEqual(city.nativeUnits.pool.snapshot(),site.unitPool);
  assert.equal(city.nativeHidden.records.size,site.markers.length);
  for(const record of city.nativeHidden.records.values())assert.equal(record.root.runtime.phase,'restored');
  assert.equal(city.nativeUnits.pool.allocate(),site.maxSlots);
 }
});

test('city save, compact region snapshots and offline replay retain the same mutated regional Unit state',()=>{
 const city=make(),marker=[...city.nativeHidden.records.values()][0];
 marker.clocks[0].clock[0]=7;
 marker.root.localFlags=1n<<42n;
 const saved=JSON.parse(city.serialize()),full=encodeSnapshot(saved);
 marker.clocks[0].clock[0]=13;
 const compact=encodeSnapshot(JSON.parse(city.serialize()),full.layoutKey);
 const restored=make();restored.restore(mergeSnapshot(compact,full).state);
 assert.equal(restored.serialize(),city.serialize());
 assert.equal(restored.nativeHidden.pool,restored.nativeUnits.pool);
 for(const command of [{type:'tax',value:10},{type:'ticks',value:2}]){
  replayCityCommand(city,command);replayCityCommand(restored,command);
 }
 assert.equal(restored.serialize(),city.serialize());
 assert.equal([...restored.nativeHidden.records.values()][0].clocks[0].clock[0],13);
});

test('cross-site, stale and overlapping regional ownership fail atomically during city restoration',()=>{
 const city=make(),saved=JSON.parse(city.serialize());
 for(const change of [
  state=>{state.nativeHidden.origin.site=regional.sites[1].key;},
  state=>{state.nativeHidden.records[0].runtime.reference.stamp++;},
  state=>{state.nativeHidden.records.push(structuredClone(state.nativeHidden.records[0]));},
 ]){
  const invalid=structuredClone(saved);change(invalid);
  assert.throws(()=>city.restore(invalid));assert.deepEqual(JSON.parse(city.serialize()),saved);
 }
 const lot={id:1,asset:'2c59d37e-e5bc6ecd',category:'r',x:10,y:10,w:8,h:8,angle:0,age:0,occupancy:0,grown:false};
 city.lots.push(lot);city.synchronizeNativeUnits(true);
 const invalid=JSON.parse(city.serialize());
 invalid.nativeUnits.lots[0].nodes[0].runtime={
  ...invalid.nativeHidden.records[0].runtime,phase:'created',
 };
 const before=city.serialize();
 assert.throws(()=>city.restore(invalid),/both a city lot and a regional Unit/);
 assert.equal(city.serialize(),before);
});

test('legacy cities retain absent regional coverage and missing definitions cannot discard saved regional progress',()=>{
 const city=make(),saved=JSON.parse(city.serialize());
 const unsupported=make(regional.sites[0],{nativeRegionalDefinitions:undefined});
 assert.throws(()=>unsupported.restore(saved),/regional definitions/);
 delete saved.nativeHidden;
 city.restore(saved);assert.equal(city.nativeHidden,null);
 assert.equal(JSON.parse(city.serialize()).nativeHidden,undefined);
});
