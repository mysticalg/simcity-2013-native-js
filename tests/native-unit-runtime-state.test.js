import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeCityUnits} from '../src/native-city-units.js';
const json=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url))),secondary=json('assets/rules/secondary-units.json'),resources=json('assets/rules/resource-init.json');
test('actual native runtime state and stamped pending events survive save without replaying initialization',()=>{
 const lot={id:0,asset:'2c59d37e-e5bc6ecd'},owner=new NativeCityUnits(secondary,resources),root=owner.ensure(lot).root;
 // Explicit owner-provided reference/clock values exercise persistence only.
 root.runtime={format:1,reference:{slot:7,stamp:3},creationTick:880,phase:'created',propertySelector:0xebacef66};root.localFlags=0x40002000n;owner.enqueueEvent(root.runtime.reference,10);
 const saved=JSON.parse(JSON.stringify(owner.snapshot())),restored=new NativeCityUnits(secondary,resources).restore(saved,[lot]);assert.deepEqual(restored.snapshot(),saved);assert.deepEqual(restored.lots.get(0).root.runtime,root.runtime);assert.notEqual(restored.lots.get(0).root.runtime,root.runtime);assert.deepEqual(restored.events,[{unit:{slot:7,stamp:3},slot:10}]);
});
test('malformed runtime or queue state cannot partially replace live node ownership',()=>{
 const lot={id:0,asset:'2c59d37e-e5bc6ecd'},owner=new NativeCityUnits(secondary,resources),root=owner.ensure(lot).root;root.runtime={format:1,reference:{slot:7,stamp:3},creationTick:880,phase:'created',propertySelector:0xebacef66};owner.enqueueEvent(root.runtime.reference,10);const saved=owner.snapshot();
 for(const mutate of [s=>s.lots[0].nodes[0].runtime.reference.stamp=-1,s=>s.lots[0].nodes[0].runtime.phase='grown',s=>s.lots[0].nodes[0].runtime.creationTick=1.5,s=>s.events[0].slot=22,s=>s.events[0].unit.slot=-1]){const bad=structuredClone(saved);mutate(bad);assert.throws(()=>owner.restore(bad,[lot]));assert.deepEqual(owner.snapshot(),saved);}
 const legacy=new NativeCityUnits(secondary,resources);legacy.ensure(lot);const restored=new NativeCityUnits(secondary,resources).restore(legacy.snapshot(),[lot]);assert.equal(restored.lots.get(0).root.runtime,undefined);assert.deepEqual(restored.events,[]);
});
test('active native Unit slots are unique while stale queued event stamps survive restore',()=>{
 const lots=[{id:0,asset:'2c59d37e-e5bc6ecd'},{id:1,asset:'2c59d37e-e5bc6ecd'}],owner=new NativeCityUnits(secondary,resources);
 for(const lot of lots){const root=owner.ensure(lot).root;root.runtime={format:1,reference:{slot:7+lot.id,stamp:3},creationTick:880,phase:'created',propertySelector:0};}
 owner.enqueueEvent({slot:7,stamp:1},10);const saved=owner.snapshot(),restored=new NativeCityUnits(secondary,resources).restore(saved,lots);assert.deepEqual(restored.events,[{unit:{slot:7,stamp:1},slot:10}]);
 const bad=structuredClone(saved);bad.lots[1].nodes[0].runtime.reference={slot:7,stamp:9};assert.throws(()=>owner.restore(bad,lots),/Duplicate active/);assert.deepEqual(owner.snapshot(),saved);
 owner.lots.get(1).root.runtime.reference.slot=7;assert.throws(()=>owner.snapshot(),/Duplicate active/);
});
