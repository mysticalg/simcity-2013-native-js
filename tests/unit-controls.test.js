import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ResourceBins} from "../src/bin-rules.js";
import {runUnitRule} from "../src/unit-rules.js";
import {initializeUnitControls,toggleUnitControls,validateUnitControls} from "../src/unit-controls.js";
import {City} from "../src/simulation.js";
import {encodeSnapshot} from "../server/snapshots.js";
import {mergeSnapshot} from "../src/snapshots.js";
const json=p=>JSON.parse(readFileSync(p)),program=json('assets/rules/unit-controls.json'),catalog=json('assets/catalog.json'),economy=json('assets/rules/economy.json');
const plant='b5923139-a8a8d19e',water='bbf240b9-bbf240b9';
test("original utility switch provider uses the UI player-rule ID and independent unit bins",()=>{
 assert.equal(program.playerRule,0x0c614160);assert.equal(program.flags.OpenForBusiness,19);assert.equal(program.flags.Normal,14);assert.equal(program.flags.Vacant,22);
 assert.deepEqual(program.declaration,{resource:0x44f5cf6c,capacity:1,amount:0});
 const initial=initializeUnitControls(program,plant),before=structuredClone(initial);
 assert.equal(initial.units.length,2);assert.ok(initial.units.every(u=>u.amount===1&&u.open));
 const off=toggleUnitControls(program,plant,initial);assert.ok(off.state.units.every(u=>u.amount===0&&!u.open));
 assert.deepEqual(initial,before);assert.deepEqual(off.trace.map(t=>[t.rule,t.ok]),[['9400af3f',true],['9400af3f',true]]);
 const on=toggleUnitControls(program,plant,off.state);assert.deepEqual(on.state,initial);assert.deepEqual(on.trace.map(t=>[t.rule,t.ok]),[['9400af3f',false],['63e5ea68',true],['9400af3f',false],['63e5ea68',true]]);
 assert.equal(initializeUnitControls(program,water).units.length,1);
});
test("native reopen guard rejects rubble, and inconsistent saves cannot partially toggle attached units",()=>{
 const context={local:new ResourceBins([[program.declaration.resource,0,1]]),localFlags:1n<<15n};
 const result=runUnitRule(program.rules[program.initializeRule],context);assert.equal(result.ok,false);assert.equal(context.local.get(program.declaration.resource).amount,0);
 const state=initializeUnitControls(program,plant);state.units[1].amount=2;const before=structuredClone(state);
 assert.throws(()=>toggleUnitControls(program,plant,state));assert.deepEqual(state,before);
 assert.throws(()=>validateUnitControls(program,plant,{format:1,units:state.units.slice(0,1)}));
});
test("utility switch commands preserve treasury and round-trip through city saves and compact snapshots",()=>{
 const city=new City(catalog,economy,{unitControls:program});city.roads=[{id:0,a:{x:0,y:-1024},b:{x:0,y:1000},gateway:true}];
 const point={x:64,y:0};assert.equal(city.plop(point,'power',0).ok,true);const lot=city.lots[0],cash=city.cash,power=city.stats.power,expenses=city.stats.expenses;
 assert.ok(power>0);const full=encodeSnapshot(JSON.parse(city.serialize()));
 assert.equal(city.toggleUnit(lot.id).ok,true);assert.equal(city.stats.power,0);assert.equal(city.cash,cash);assert.equal(city.stats.expenses,expenses,'Closed maintenance remains unresolved; do not invent a new charge');
 const state=JSON.parse(city.serialize()),delta=encodeSnapshot(state,full.layoutKey);assert.ok(!delta.state.roads);assert.deepEqual(mergeSnapshot(delta,full).state.lots[0].unitControls,state.lots[0].unitControls);
 const restored=new City(catalog,economy,{unitControls:program});restored.restore(mergeSnapshot(delta,full).state);assert.equal(restored.unitIsOpen(restored.lots[0]),false);assert.equal(restored.stats.power,0);
 assert.equal(restored.toggleUnit(lot.id).ok,true);assert.equal(restored.stats.power,power);assert.equal(restored.cash,cash);
 const legacy=JSON.parse(city.serialize());delete legacy.lots[0].unitControls;restored.restore(legacy);assert.equal(restored.unitIsOpen(restored.lots[0]),true);assert.equal(restored.toggleUnit(lot.id).ok,true);assert.equal(restored.stats.power,0);
 assert.equal(restored.toggleUnit(999999).ok,false);
});
