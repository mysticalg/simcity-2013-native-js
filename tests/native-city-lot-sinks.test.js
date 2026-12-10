import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
import {NativeCityLotSinks} from '../src/native-city-lot-sinks.js';
import {NativeUnitSinkRegistry} from '../src/native-unit-sink-registry.js';
import {NativeHiddenSinks} from '../src/native-hidden-sinks.js';
import {nativeCityLotFrameProvider} from '../src/native-city-lot-frame.js';
import {NativeCityResidentialHomes} from '../src/native-city-residential-homes.js';
import {nativeCorePeriodsFromClock} from '../src/native-core-periods.js';
import {placeFreshNativeResidence} from '../src/native-residential-lifecycle.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(row=>row.key==='CapeTrinity:1027'),maps=json('assets/rules/residential-maps.json');
const resources=json('assets/rules/resource-init.json'),secondary=json('assets/rules/secondary-units.json'),catalogue=json('assets/rules/unit-sink-bindings.json'),creation=json('assets/rules/residential-create.json'),construction=json('assets/rules/residential-construction.json');
const source=await loadNativeCityMaps(maps,site.key,async file=>{const data=readFileSync(new URL('../assets/'+file,import.meta.url));return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);});
const mapBootstrap={key:site.key,fields:source.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:source.baselines.get(field.resource)}))};
const make=()=>new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{clock:json('assets/rules/clock.json'),nativeRegionalDefinitions:json('assets/rules/regional-population.json'),nativeUnitDefinitions:{secondary,resources},nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)},nativeMapDefinitions:maps,nativeMapBootstrap:mapBootstrap,roadTypes:json('assets/roads/catalog.json'),trafficRules:json('assets/roads/traffic-runtime.json'),roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-800,y:0},b:{x:800,y:0}}]});
const ordered=ids=>[...new Set(ids)].sort((a,b)=>a-b);
function sharedOwner(city){
 const referenceIds=ordered([...catalogue.referencedIds.resources,...Object.values(resources.assets).flatMap(asset=>asset.layers.flatMap(layer=>layer.declarations.map(row=>row.resource)))]),ruleIds=ordered([...catalogue.referencedIds.rules,...Object.values(resources.assets).flatMap(asset=>asset.layers.flatMap(layer=>(layer.ruleRegistrations['08080d58']??[]).map(row=>row[0])))]);
 const registry=new NativeUnitSinkRegistry(catalogue,{referenceIds,ruleIds}),core={units:[],targetPool:{size:0,free:[]},targetRecords:[],sinkObservers:[],sinkHandlers:[],busy:0};
 return new NativeHiddenSinks({hidden:city.nativeHidden,globals:city.nativeGlobals,core,registry,sinkHandlerIndices:()=>[],unitResources:resources.assets});
}
const frameForLot=nativeCityLotFrameProvider(json('assets/catalog.json'),()=>37.75); // Explicit scenario terrain interface.
test('actual fresh residence registers97original targets through owned pool, bins, flags and rule-instance order',()=>{
 const city=make(),asset='a39164d9-f2c144d4';assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],sharedSinks=sharedOwner(city),adapter=new NativeCityLotSinks({city,creation,construction,sharedSinks,frameForLot}),receivers=[];
 adapter.bindWorld({registerSignalReceiver:(reference,target)=>receivers.push({reference,target})});
 const[hiddenSlot,hiddenRecord]=city.nativeHidden.records.entries().next().value;sharedSinks.register(hiddenRecord,hiddenSlot);
 const placed=placeFreshNativeResidence(city,lot.id,creation,construction,{fresh:true,creationTick:880,resetRejectedUnit:()=>assert.fail('Unexpected rejected low-density source placement'),beforeCreation:(root,runtime)=>adapter.register(lot.id,runtime.reference),emitEvent:()=>{},unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),asset)});
 assert.equal(placed.ok,true);const record=city.nativeUnits.lots.get(lot.id),ref=record.root.runtime.reference,unit=adapter.unitForReference(ref);
 assert.equal(unit,sharedSinks.core.units[ref.slot]);assert.equal(unit.deliveryRules.length,97);assert.equal(sharedSinks.core.targetRecords.length,97);assert.equal(unit.ruleInstances.length,98);
 const original=resources.assets[asset].layers.flatMap(layer=>layer.ruleRegistrations['08080d58']??[]).map(key=>sharedSinks.registry.ruleIndex(key[0]));assert.deepEqual(unit.ruleInstances,original);
 assert.equal(unit.instance2ac,record.root.runtime.propertySelector);assert.equal(unit.controlWords[0],Number(record.root.localFlags&0xffffffffn));assert.equal(record.root.local.get(0xc34ce87f).amount,0);
 assert.equal(receivers.length,1);assert.equal(receivers[0].target,unit.deliveryRules[96].targetIndex);adapter.refresh(lot.id,true);
 const resource=0xc34ce87f,index=unit.binEntries.findIndex(row=>row.resourceIndex===sharedSinks.registry.resourceIndex(resource)),bin=record.root.local.get(resource);
 record.root.local.set(resource,0,bin.capacity);assert.equal(unit.binEntries[index].amount,0);assert.equal(unit.binEntries[index].capacity,bin.capacity);
 const saved={owner:{kind:'lot',lotId:lot.id,nodeId:0},slot:ref.slot,stamp:ref.stamp,definitionIndex:unit.definitionIndex,binChanges:unit.binChanges,...adapter.snapshotUnit(ref.slot)};
 assert.ok(unit.definitionIndex>0);const coreSnapshot=sharedSinks.snapshot();
 const restored=make();restored.restore(city.serialize());const restoredSinks=sharedOwner(restored),next=new NativeCityLotSinks({city:restored,creation,construction,sharedSinks:restoredSinks,frameForLot});restoredSinks.restore(coreSnapshot,{bindExternal:saved=>next.restoreBinding(saved)});const restoredUnit=next.unitForReference(ref);
 assert.deepEqual(restoredSinks.snapshot(),coreSnapshot);assert.deepEqual(next.snapshotUnit(ref.slot),adapter.snapshotUnit(ref.slot));assert.equal(restoredUnit,restoredSinks.core.units[ref.slot]);assert.equal(next.unitForReference({...ref,stamp:ref.stamp+1}),null);assert.equal(restored.nativeUnits.lots.get(lot.id).root.runtime.phase,'created');
});

function homesOwner(city,saved=null){
 const sinks=sharedOwner(city),adapter=new NativeCityLotSinks({city,creation,construction,sharedSinks:sinks,frameForLot}),core=sinks.core;core.word17a0=880;core.periods=nativeCorePeriodsFromClock(json('assets/rules/clock.json'));const calls=[];
 const world={registerSignalReceiver(){},runPeriodicRoot(){assert.fail('This lifecycle scenario does not dispatch construction');},place(lotId,tick){calls.push(lotId);const asset=city.nativeUnits.lots.get(lotId).asset;return placeFreshNativeResidence(city,lotId,creation,construction,{fresh:true,creationTick:tick,resetRejectedUnit(){},beforeCreation:(root,runtime)=>adapter.register(lotId,runtime.reference,world),emitEvent(){},unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),asset)});}};
 const owner=new NativeCityResidentialHomes({city,creation,construction,core,world,sinks:adapter,snapshot:saved});return {owner,adapter,world,calls,core};
}

test('one-time legacy home migration uses intact OnCreate once, preserves owned bins and binds saved lifetime without refilling',()=>{
 const city=make(),asset='a39164d9-f2c144d4';assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],root=city.nativeUnits.lots.get(lot.id).root,bin=root.local.get(0xc34ce87f);root.local.set(0xc34ce87f,1,bin.capacity);
 const {owner,adapter,calls}=homesOwner(city);assert.equal(owner.reconcile()[0].ok,true);assert.deepEqual(calls,[lot.id]);assert.equal(root.local.get(0xc34ce87f).amount,1);const reference={...root.runtime.reference},before=city.serialize();assert.deepEqual(owner.reconcile(),[]);assert.equal(city.serialize(),before);assert.deepEqual(root.runtime.reference,reference);
 const periodic=owner.periodicUnits();assert.equal(periodic.length,1);assert.equal(periodic[0].profile.periodic[0].sourceInstance,91);assert.equal(periodic[0].record.clocks[0].rule,'427e0344');assert.equal(periodic[0].record.clocks[0].clock[4],0);assert.equal(adapter.unitForReference(reference).ruleInstances.length,98);
 const state=owner.snapshot(),restored=make();restored.restore(city.serialize());const next=homesOwner(restored,state);assert.deepEqual(next.owner.reconcile(),[]);assert.deepEqual(next.calls,[]);assert.deepEqual(next.owner.snapshot(),state);assert.equal(restored.nativeUnits.lots.get(lot.id).root.local.get(0xc34ce87f).amount,1);
});

test('rejected legacy medium-density setup is attempted once across reload; partial lifetimes are never recreated',()=>{
 const city=make(),asset='2c59d37e-e5bc6ecd';assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],root=city.nativeUnits.lots.get(lot.id).root,bins=structuredClone([...root.local.bins]),{owner,calls}=homesOwner(city);const result=owner.reconcile();assert.equal(result[0].ok,false);assert.equal(result[0].eligibility.rule,'c86472ea');const pool=city.nativeUnits.pool.snapshot();owner.reconcile();assert.equal(calls.length,1);assert.deepEqual(city.nativeUnits.pool.snapshot(),pool);assert.deepEqual([...root.local.bins],bins);
 const restored=make();restored.restore(city.serialize());const next=homesOwner(restored,owner.snapshot());next.owner.reconcile();assert.deepEqual(next.calls,[]);assert.deepEqual(restored.nativeUnits.pool.snapshot(),pool);
 root.localFlags=0n;assert.throws(()=>owner.reconcile(),/Partial residential/);
});
