import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeHiddenSinks} from '../src/native-hidden-sinks.js';
import {NativeUnitSinkRegistry} from '../src/native-unit-sink-registry.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeUnitPool} from '../src/native-unit-pool.js';
import {NativeCityGlobals} from '../src/native-city-globals.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const definitions=json('assets/rules/regional-population.json'),catalogue=json('assets/rules/unit-sink-bindings.json');
const references=[...new Set([...catalogue.referencedIds.resources,...Object.values(definitions.resourceDefinitions.assets).flatMap(asset=>asset.layers.flatMap(layer=>layer.declarations.map(row=>row.resource)))])].sort((a,b)=>a-b);
const registry=new NativeUnitSinkRegistry(catalogue,{referenceIds:references,ruleIds:[...new Set([...catalogue.referencedIds.rules,...Object.keys(definitions.rules).map(id=>parseInt(id,16))])].sort((a,b)=>a-b)});
const bootstrap={key:'CapeTrinity:1027',snapshot:json('assets/regions/cape-trinity/1027-globals.json')};
function setup(){
 const hidden=new NativeHiddenUnits(definitions,new NativeUnitPool(),bootstrap.key,json('assets/rules/clock.json')).initializeBootstrap();
 const globals=new NativeCityGlobals({selected:json('assets/rules/city-global-resources.json'),declarations:json('assets/rules/global-bins.json')},bootstrap);
 const core={units:[],targetPool:{size:0,free:[]},targetRecords:[],sinkObservers:[],sinkHandlers:[],busy:0};
 const owner=new NativeHiddenSinks({hidden,globals,core,registry,sinkHandlerIndices:()=>[]});
 return{hidden,globals,core,owner};
}
function newborn(hidden){
 const slot=hidden.pool.allocate(),reference=hidden.pool.finishSetup(slot),source=[...hidden.records.values()][0];
 return hidden.addFresh('unit-a9c0518d',{reference,uid:hidden.nextUid++,creationTick:16,currentTick:16,transform:structuredClone(source.transform),normalizedPosition:[0,0],zoneIndex:-1,graphicsGroup:0,propertySelector:0,boundTransaction:-1});
}

test('real hidden Unit declarations register twelve original sinks with inventory, controls and frame aliases',()=>{
 const {hidden,globals,core,owner}=setup(),record=newborn(hidden),slot=record.root.runtime.reference.slot;
 owner.register(record,slot);const unit=core.units[slot];assert.equal(unit.deliveryRules.length,12);assert.equal(core.targetPool.size,12);
 const [resource,row]=record.root.local.bins.entries().next().value,view=unit.binEntries.find(bin=>bin.resourceIndex===registry.resourceIndex(resource));
 row.amount=1;assert.equal(view.amount,1);view.amount=0;assert.equal(row.amount,0);
 record.root.localFlags=0x100000002n;assert.deepEqual(unit.controlWords,[2,1]);
 globals.controlWords[1]=4;assert.deepEqual(core.globalControlWords,globals.controlWords);
 record.bytes['64']=0;owner.refresh(record,slot,false);assert.ok(core.targetRecords.every(target=>target.capacity===0));
 const revisions=new Map([[slot,5]]);owner.bindResourceRevisions({get:index=>revisions.get(index),set:(index,value)=>revisions.set(index,value)});
 assert.equal(unit.binChanges,5);unit.binChanges++;assert.equal(revisions.get(slot),6);
 record.transform.position[0]++;assert.equal(unit.frame.position[0],record.transform.position[0]);
});

test('original hidden target ownership round-trips without rerunning registration or refilling bins',()=>{
 const state=setup(),record=newborn(state.hidden),slot=record.root.runtime.reference.slot;
 state.owner.register(record,slot);const saved=state.owner.snapshot(),hiddenSaved=state.hidden.snapshot();
 const next=setup();next.hidden.pool.stamps574.splice(0,next.hidden.pool.stamps574.length,...state.hidden.pool.stamps574);next.hidden.pool.stamps584.splice(0,next.hidden.pool.stamps584.length,...state.hidden.pool.stamps584);next.hidden.restore(hiddenSaved);
 next.core.sinkHandlers.push(()=>{throw Error('Restore must not register existing targets again');});
 next.owner.restore(JSON.parse(JSON.stringify(saved)));assert.deepEqual(next.owner.snapshot(),saved);
 assert.equal(next.core.units[slot].binEntries[0].amount,record.root.local.bins.values().next().value.amount);
});

test('source marker invalidation/reset removes only the target-free stale core slot',()=>{
 const {hidden,core,owner}=setup(),record=[...hidden.records.values()][0],slot=record.root.runtime.reference.slot;
 owner.register(record,slot);assert.equal(core.targetPool.size,0);
 assert.throws(()=>owner.resetRetired(slot),/retired/);
 hidden.pool.invalidate(slot);hidden.records.delete(slot);hidden.pool.release(slot,()=>owner.resetRetired(slot));
 assert.equal(core.units[slot],undefined);assert.equal(owner.views.has(slot),false);assert.ok(hidden.pool.free.includes(slot));
});

test('saving between marker invalidation and the next prepass preserves deferred reset timing',()=>{
 const {hidden,core,owner}=setup(),record=[...hidden.records.values()][0],slot=record.root.runtime.reference.slot;
 owner.register(record,slot);const stamp=record.root.runtime.reference.stamp;
 hidden.pool.invalidate(slot);hidden.records.delete(slot);record.bytes['65']=1;
 const beforePool=hidden.pool.snapshot(),saved=owner.snapshot();assert.deepEqual(saved.retiredUnits,[{slot,stamp}]);assert.deepEqual(hidden.pool.snapshot(),beforePool);
 const next=setup();next.hidden.pool.stamps574.splice(0,next.hidden.pool.stamps574.length,...hidden.pool.stamps574);next.hidden.pool.stamps584.splice(0,next.hidden.pool.stamps584.length,...hidden.pool.stamps584);next.hidden.restore(hidden.snapshot());
 next.owner.restore(saved);assert.deepEqual(next.owner.snapshot(),saved);assert.equal(next.hidden.pool.free.includes(slot),false);
 next.hidden.pool.release(slot,()=>next.owner.resetRetired(slot));assert.equal(next.owner.retiredViews.size,0);assert.ok(next.hidden.pool.free.includes(slot));
});
