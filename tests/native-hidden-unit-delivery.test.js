import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeUnitPool} from '../src/native-unit-pool.js';
import {NativeCityGlobals} from '../src/native-city-globals.js';
import {NativeHiddenSinks} from '../src/native-hidden-sinks.js';
import {NativeUnitSinkRegistry} from '../src/native-unit-sink-registry.js';
import {NativeHiddenUnitPhase} from '../src/native-hidden-unit-phase.js';
import {NativeHiddenUnitDelivery} from '../src/native-hidden-unit-delivery.js';
import {createWorkerTransactionQueue} from '../src/worker-departures.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const definitions=json('assets/rules/regional-population.json'),catalogue=json('assets/rules/unit-sink-bindings.json');
function setup(){
 const pool=createWorkerTransactionQueue(),unitPool=new NativeUnitPool(),hidden=new NativeHiddenUnits(definitions,unitPool,'CapeTrinity:1027',json('assets/rules/clock.json')).initializeBootstrap();
 const globals=new NativeCityGlobals({selected:json('assets/rules/city-global-resources.json'),declarations:json('assets/rules/global-bins.json')},{key:'CapeTrinity:1027',snapshot:json('assets/regions/cape-trinity/1027-globals.json')});
 const references=[...new Set([...catalogue.referencedIds.resources,...Object.values(definitions.resourceDefinitions.assets).flatMap(asset=>asset.layers.flatMap(layer=>layer.declarations.map(row=>row.resource)))])].sort((a,b)=>a-b);
 const registry=new NativeUnitSinkRegistry(catalogue,{referenceIds:references,ruleIds:[...new Set([...catalogue.referencedIds.rules,...Object.keys(definitions.rules).map(id=>parseInt(id,16))])].sort((a,b)=>a-b)});
 const core={units:[],targetPool:{size:0,free:[]},targetRecords:[],sinkObservers:[],sinkHandlers:[],busy:0,word17a0:16,word1904:0,word1908:-1,stream:{write:()=>true},transactions:pool.transactions,deferred:pool.queue,transactionPool:pool.generations,transactionGenerations:[]};
 const sharedSinks=new NativeHiddenSinks({hidden,globals,core,registry,sinkHandlerIndices:()=>[]}),phase=new NativeHiddenUnitPhase({hidden,core});
 const slot=unitPool.allocate(),reference=unitPool.finishSetup(slot),source=[...hidden.records.values()][0];
 const record=hidden.addFresh('unit-a9c0518d',{reference,uid:hidden.nextUid++,creationTick:16,currentTick:16,transform:structuredClone(source.transform),normalizedPosition:[0,0],zoneIndex:-1,graphicsGroup:0,propertySelector:0,boundTransaction:-1});
 sharedSinks.register(record,slot);phase.initializeRecord(record,slot);
 const entries=Object.keys(definitions.transports).map(key=>parseInt(key,16)),city={nativeHidden:hidden,nativeUnits:{pool:unitPool},nativeGlobals:globals};
 const owner=new NativeHiddenUnitDelivery({city,core,pool,registry,sharedSinks,phase,transport:{entryIndex:identity=>entries.indexOf(identity),canReach:()=>assert.fail('A return-only resource program does not query roads')}});
 return{owner,hidden,core,pool,registry,phase,sharedSinks,record,slot,entries,globals};
}

test('all selected regional delivery bindings and their successor closure match the separately recovered source catalogue',()=>{
 for(const [asset,profile]of Object.entries(definitions.assets)){
  const original=catalogue.assets[asset].bindings;
  assert.deepEqual(profile.deliveryBindings.map(row=>[row.bindingIndex,row.sink,row.rule,row.resource]),original.map(row=>[row.bindingIndex,row.sinkKey,row.ruleKey,row.resourceKey]));
  const registrations=definitions.resourceDefinitions.assets[asset].layers.flatMap(layer=>(layer.ruleRegistrations['08080d58']??[]).map(key=>key[0].toString(16).padStart(8,'0')));
  assert.deepEqual(profile.periodic.map(row=>row.rule),registrations);
  const pending=profile.deliveryBindings.filter(row=>row.rule).map(row=>row.rule[0].toString(16).padStart(8,'0')),seen=new Set();
  while(pending.length){const id=pending.pop();if(id==='00000000'||id==='ffffffff'||seen.has(id))continue;seen.add(id);const rule=definitions.rules[id];assert.ok(rule,'delivery closure '+id);pending.push(rule.onSuccessRule,rule.onFailRule);}
 }
});

test('hidden return execution uses the actual bound transaction, exact dynamic instance cache and saved Unit inventories',()=>{
 const state=setup(),{owner,hidden,record,slot,entries,core}=state,reference=record.root.runtime.reference;
 const first=hidden.appendRuleInstance(reference,'57edd47c'),second=hidden.appendRuleInstance(reference,'57edd47c');
 const sourceRule=definitions.rules['2d34dc02'],tx=owner.world.createTransaction(slot,sourceRule.transportId,sourceRule,entries.indexOf(sourceRule.transportId));record.boundTransaction=tx.id;
 const context=owner.context(slot);assert.equal(context.agent,tx.bins);assert.equal(context.local,record.root.local);assert.equal(context.global,state.globals.bins);assert.equal(context.boundTransaction,tx);
 assert.equal(owner.eligible(slot,definitions.rules['57edd47c']),true);
 const beforeLocal=JSON.stringify([...record.root.local.bins]),prefix=structuredClone(record.clocks),result=owner.execute(slot,second);
 assert.equal(result.trace[0].id,'57edd47c');assert.equal(result.trace[0].ok,true);assert.equal(result.trace[1].id,'5fcc2c31');
 assert.deepEqual(record.countCache[first],[0,-1,-1]);assert.ok(record.countCache[second][1]>=0);assert.equal(record.ruleInstances[record.countCache[second][1]],'5fcc2c31');
 assert.deepEqual(record.clocks,prefix);assert.equal(JSON.stringify([...record.root.local.bins]),beforeLocal);assert.equal(core.units[slot].boundTransaction,tx.id);
 const saved=hidden.snapshot(),restored=new NativeHiddenUnits(definitions,hidden.pool,'CapeTrinity:1027',json('assets/rules/clock.json')).restore(saved);
 assert.deepEqual(restored.snapshot(),saved);
});
