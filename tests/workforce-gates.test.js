import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {knownSinkFlags} from '../src/sink-admission.js';
import {City} from '../src/simulation.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),controls=json('rules/unit-controls.json'),source=json('rules/workforce-gates-source.json'),catalog=json('catalog.json'),economy=json('rules/economy.json');
const id='b5923139-a8a8d19e',bit=1n<<19n;

test('all six original workforce entries require OpenForBusiness; visitor entry is excluded',()=>{
 assert.equal(source.source.sha256,'a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381');
 assert.deepEqual(controls.workforce.profiles,source.profiles);assert.equal(Object.keys(source.profiles).length,6);
 for(const profile of Object.values(source.profiles))assert.ok(profile.commonFlags.some(t=>t.bit===controls.flags.OpenForBusiness&&t.value));
 const {bindings,sinks}=source.evidence[id];assert.equal(bindings.length,6);assert.equal(new Set(bindings.map(b=>b.sink)).size,6);
 for(const binding of bindings){assert.equal(binding.bundle,'30645625');assert.ok(sinks[binding.sink].flagTests.some(t=>t.bit===19&&t.value));}
 assert.ok(!bindings.some(b=>b.sink==='1a32f13d'));assert.ok(source.profiles[id].commonFlags.some(t=>t.bit===controls.flags.OpenForBusiness&&t.value));
});

test('partial flag knowledge proves rejection without granting worker admission',()=>{
 const tests=controls.workforce.profiles[id].commonFlags;
 assert.deepEqual(knownSinkFlags(tests,{knownMask:bit,flags:0n}),{status:'blocked',bit:19});
 const open=knownSinkFlags(tests,{knownMask:bit,flags:bit});assert.equal(open.status,'unknown');assert.ok(open.missing.includes(8));assert.ok(!open.missing.includes(19));
 assert.deepEqual(knownSinkFlags(tests,{knownMask:0n,flags:0n}),{status:'unknown',missing:tests.map(t=>t.bit)});
 assert.deepEqual(knownSinkFlags([{bit:19,value:true}],{knownMask:bit,flags:bit}),{status:'matched'});
 for(const state of [{knownMask:0n,flags:bit},{knownMask:-1n,flags:0n},{knownMask:1n<<64n,flags:0n},{knownMask:bit,flags:19}])assert.throws(()=>knownSinkFlags(tests,state),/Invalid partial/);
 for(const bad of [[{bit:64,value:true}],[{bit:19,value:1}],[{bit:19,value:true},{bit:19,value:false}]])assert.throws(()=>knownSinkFlags(bad,{knownMask:bit,flags:0n}),/Invalid native flag requirement/);
});

test('actual shutdown removes only estimated open jobs and restores without changing capacity or cash',()=>{
 const city=new City(catalog,economy,{unitControls:controls,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});city.maintenancePolicy=1;
 assert.ok(city.plop({x:-200,y:64},'power').ok);assert.ok(city.plop({x:0,y:48},'water').ok);
 const wind=city.lots.find(l=>l.category==='power'),water=city.lots.find(l=>l.category==='water'),cash=city.cash;
 assert.deepEqual(city.jobSlots(wind),{capacity:13,open:13});assert.deepEqual(city.jobSlots(water),{capacity:0,open:0});assert.equal(city.stats.jobs,13);
 assert.ok(city.toggleUnit(wind.id).ok);assert.deepEqual(city.jobSlots(wind),{capacity:13,open:0});assert.equal(city.stats.jobs,0);assert.equal(city.stats.jobCapacity,13);assert.equal(city.cash,cash);assert.equal(city.stats.expenses,100);
 const saved=city.serialize(),restored=new City(catalog,economy,{unitControls:controls});restored.restore(saved);assert.equal(restored.serialize(),saved);assert.equal(restored.stats.jobs,0);assert.equal(restored.stats.jobCapacity,13);
 assert.ok(restored.toggleUnit(wind.id).ok);assert.equal(restored.stats.jobs,13);assert.equal(restored.stats.jobCapacity,13);assert.equal(restored.cash,cash);assert.equal(restored.stats.expenses,180);
 assert.ok(restored.toggleUnit(water.id).ok);assert.equal(restored.stats.jobs,13);assert.equal(restored.stats.expenses,80);
 const unknown=structuredClone(wind);delete unknown.unitControls;assert.deepEqual(city.jobSlots(unknown),{capacity:13,open:13},'No native switch state is not an invented rejection');
});

test('the gate changes computed reports only; legacy city simulation and serialized state remain identical',()=>{
 const before=structuredClone(controls);delete before.workforce;
 const make=rules=>new City(catalog,economy,{unitControls:rules,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});
 const old=make(before),current=make(controls);
 for(const city of [old,current]){assert.ok(city.plop({x:-200,y:64},'power').ok);assert.ok(city.toggleUnit(city.lots[0].id).ok);city.tick(121);}
 assert.equal(old.stats.jobs,13);assert.equal(current.stats.jobs,0);assert.equal(current.stats.jobCapacity,13);assert.equal(current.serialize(),old.serialize());
});
