import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeUnitPool} from '../src/native-unit-pool.js';
const data=JSON.parse(readFileSync(new URL('../assets/rules/regional-population.json',import.meta.url)));

test('all original regional Unit slots remain reserved with source load stamps0',()=>{
 assert.equal(data.unitPoolLoad.owner,'005ed820');assert.equal(data.sites.length,10);
 for(const site of data.sites){
  assert.equal(site.sourceUnits.length,site.maxSlots);assert.equal(site.sourceUnitCount,site.maxSlots);
  assert.deepEqual(site.sourceUnits.map(unit=>unit.slot).sort((a,b)=>a-b),Array.from({length:site.maxSlots},(_,i)=>i));
  assert.equal(new Set(site.sourceUnits.map(unit=>unit.uid)).size,site.maxSlots);
  assert.deepEqual(site.unitPool,{format:1,stamps574:Array(site.maxSlots).fill(0),stamps584:Array(site.maxSlots).fill(0),free:[]});
  const pool=new NativeUnitPool(site.unitPool);
  for(const marker of site.markers){assert.deepEqual(pool.reference(marker.slot),{slot:marker.slot,stamp:0});assert.deepEqual(site.sourceUnits.find(unit=>unit.slot===marker.slot),{slot:marker.slot,unit:marker.unit,uid:marker.uid});}
  assert.equal(pool.allocate(),site.maxSlots);assert.deepEqual(pool.finishSetup(site.maxSlots),{slot:site.maxSlots,stamp:1});
  assert.ok(site.sourceUnits.every(unit=>unit.uid<site.nextUid));
 }
});

test('source regional markers keep saved flags and inventories distinct from fresh immigrant Unit creation',()=>{
 const markers=data.sites.flatMap(site=>site.markers);assert.equal(markers.length,20);
 for(const marker of markers){assert.equal(marker.unit,'e5b99030');assert.deepEqual(marker.bins,[]);assert.deepEqual(marker.flagsWords,[0,0]);assert.equal(marker.creationTick,0);assert.equal(marker.runtimeTransform.revision,0);}
 assert.deepEqual(data.assets['unit-a9c0518d'].initialFlagsWords,[1<<21,0]);
 assert.equal(data.assets['unit-e5b99030'].periodic[0].rule,'15a83166');
 assert.equal(data.rules['15a83166'].raw[26],0xa9c0518d);assert.equal(data.rules['ba84f7fc'].raw[26],0x0bae5713);
 assert.equal(data.rules['61f84e7b'].raw[1],0x30000000);
});
