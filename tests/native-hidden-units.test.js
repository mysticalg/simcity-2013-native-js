import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeUnitPool} from '../src/native-unit-pool.js';
import {nativeSpawnUnitTransform} from '../src/unit-spawn-transform.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),definitions=json('assets/rules/regional-population.json'),clock=json('assets/rules/clock.json');
function make(key='CapeTrinity:1027'){const pool=new NativeUnitPool(),owner=new NativeHiddenUnits(definitions,pool,key,clock);owner.initializeBootstrap();return{pool,owner};}
test('all ten source bootstraps reserve original zero-generation slots and restore marker flags, transforms, clocks without OnCreate',()=>{
 for(const site of definitions.sites){
  const{pool,owner}=make(site.key);assert.deepEqual(pool.snapshot(),site.unitPool);assert.equal(owner.records.size,site.markers.length);
  for(const marker of site.markers){const record=owner.get({slot:marker.slot,stamp:0});assert.ok(record);assert.equal(record.uid,marker.uid);assert.equal(record.root.runtime.phase,'restored');assert.equal(record.root.localFlags,0n);assert.equal(record.root.local.bins.size,0);assert.deepEqual(record.transform,marker.runtimeTransform);assert.deepEqual(record.bytes,{'64':1,'65':0,'66':0,'67':1});assert.equal(record.clocks.length,1);assert.equal(record.clocks[0].rule,'15a83166');assert.equal(record.boundTransaction,-1);}
  const slot=pool.allocate();assert.equal(slot,site.maxSlots);assert.deepEqual(pool.finishSetup(slot),{slot,stamp:1});
 }
});
test('hidden Unit mutable flags/clocks and a genuinely declared newborn survive JSON and reject stale/cross-site state atomically',()=>{
 const{pool,owner}=make(),marker=[...owner.records.values()][0],slot=pool.allocate(),reference=pool.finishSetup(slot),definition='unit-a9c0518d',profile=definitions.assets[definition];
 const transform=nativeSpawnUnitTransform(marker.transform,[-1,0,0],profile.spawnSize,[-8,-8,-1024,8,8,1024]);
 //Normalized grid/UID inputs are explicit controlled owner values here. This
 //test exercises persistence; it does not claim the birth action dispatcher.
 const record=owner.addFresh(definition,{reference,uid:owner.nextUid,creationTick:16,currentTick:16,transform,normalizedPosition:[0,0],zoneIndex:-1,graphicsGroup:0,propertySelector:0,boundTransaction:-1});
 record.root.runtime.phase='created';marker.clocks[0].clock[0]=9;marker.root.localFlags=1n<<42n;
 const saved=JSON.parse(JSON.stringify(owner.snapshot())),restored=new NativeHiddenUnits(definitions,new NativeUnitPool(pool.snapshot()),owner.site.key,clock);restored.restore(saved);assert.deepEqual(restored.snapshot(),saved);assert.equal(restored.get(reference).root.runtime.phase,'created');
 for(const edit of[s=>s.records[0].runtime.reference.stamp++,s=>s.records.push(structuredClone(s.records[0])),s=>s.origin.site='CapeTrinity:1026',s=>s.records[0].transform.position[0]=null]){const bad=structuredClone(saved),before=restored.snapshot();edit(bad);assert.throws(()=>restored.restore(bad));assert.deepEqual(restored.snapshot(),before);}
});
