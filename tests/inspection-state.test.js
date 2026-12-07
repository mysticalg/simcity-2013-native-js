import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {buildingInspectionState,roadInspectionState} from '../src/inspection-state.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const make=()=>new City(json('catalog.json'),json('rules/economy.json'),{
 roadTypes:json('roads/catalog.json'),trafficRules:json('roads/traffic-runtime.json'),unitControls:json('rules/unit-controls.json'),
 roads:[{id:0,gateway:true,sourceEntry:0x13e5fc33,a:{x:-128,y:-400},b:{x:0,y:-400}}]});

test('inspection follows real utility shutdown, maintenance and residential development state without changing the city',()=>{
 const city=make();city.maintenancePolicy=1;
 assert.ok(city.plop({x:-64,y:-320},'power').ok);
 const utility=city.lots[0],before=city.serialize(),state=buildingInspectionState(city,utility,true);
 assert.equal(state.id,utility.id);assert.equal(state.asset,utility.asset);assert.equal(state.open,true);assert.equal(state.canToggle,true);assert.equal(state.maintenance,city.maintenanceCost(utility));assert.equal(state.density,undefined);assert.equal(city.serialize(),before);
 assert.ok(city.toggleUnit(utility.id).ok);const closed=buildingInspectionState(city,utility,false);
 assert.equal(closed.editable,false);assert.equal(closed.open,false);assert.equal(closed.maintenance,0);assert.match(closed.description,/Shut down/);
 assert.ok(city.road({x:0,y:-400},{x:128,y:-400},0x13e5fc33).ok);
 assert.ok(city.plop({x:64,y:-350},'r').ok);const home=city.lots[1],residential=buildingInspectionState(city,home,true);
 assert.deepEqual(residential.density,city.densityStatus(home));assert.equal(residential.canToggle,false);assert.equal(residential.maintenance,undefined);assert.match(residential.hint,/Worker capacity/);
});

test('road inspection reflects upgrade, treasury and gateway restrictions and visitor permissions',()=>{
 const city=make();assert.ok(city.road({x:0,y:-400},{x:128,y:-400},0x13e5fc33).ok);const road=city.roads[1],before=city.serialize();
 let state=roadInspectionState(city,road,true);assert.equal(state.actions.upgrade.enabled,true);assert.match(state.actions.upgrade.label,/512/);assert.equal(state.actions.downgrade.enabled,false);assert.equal(city.serialize(),before);
 assert.equal(roadInspectionState(city,road,false).actions.upgrade.enabled,false);assert.equal(roadInspectionState(city,city.roads[0],true).actions.upgrade.enabled,false);
 city.cash=511;state=roadInspectionState(city,road,true);assert.equal(state.actions.upgrade.enabled,false);assert.match(state.actions.upgrade.label,/Not enough/);
 city.cash=512;assert.ok(city.changeRoad(road.id).ok);state=roadInspectionState(city,road,true);assert.match(state.description,/2 car lanes/);assert.equal(state.actions.downgrade.enabled,true);
});
