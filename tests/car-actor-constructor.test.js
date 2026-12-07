import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeConstructCarActor} from '../src/car-actor-state.js';
import {nativeGetOrCreateCarActor} from '../src/car-actor-storage.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-actor-constructor.json',import.meta.url)));

test('actor construction matches 48 whole native executions and preserves unwritten curve/sample/cache storage',()=>{
 assert.equal(fixture.routine,'00725fa0');assert.equal(fixture.cases.length,48);
 for(const row of fixture.cases){const actor=structuredClone(row.initial),curve=actor.curve,samples=actor.curveSamples,rows=actor.rows,reservations=actor.reservations;nativeConstructCarActor(actor,row.defaults);const {cachedRoute,...payload}=actor;assert.deepEqual(payload,row.expected);assert.equal(actor.curve,curve);assert.equal(actor.curveSamples,samples);assert.equal(actor.rows,rows);assert.equal(actor.reservations,reservations);assert.equal(actor.cachedRoute[0],-1);assert.equal(actor.field1a0,1);assert.equal(actor.routeState.words[10],0xbf800000);}
});

test('native get-or-create preserves a moving actor and its reservations across repeated lookups',()=>{
 const row=fixture.cases[0],state={actors:new Map()},calls=[],p={constructorDefaults:row.defaults,allocateActorStorage:id=>{calls.push(id);return structuredClone(row.initial);}},actor=nativeGetOrCreateCarActor(state,7,p);
 actor.currentSpeed=4;actor.reservations.push({key:1,encodedPath:8,amount:1});actor.cachedRoute[3]=9;
 assert.equal(nativeGetOrCreateCarActor(state,7),actor);assert.deepEqual(calls,[7]);assert.equal(actor.currentSpeed,4);assert.deepEqual(actor.reservations,[{key:1,encodedPath:8,amount:1}]);assert.equal(actor.cachedRoute[3],9);assert.equal(state.actors.size,1);
 assert.throws(()=>nativeGetOrCreateCarActor(state,8,{allocateActorStorage:()=>({})}),/constructor allocation/);assert.equal(state.actors.has(8),false);
});
