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
import {NativeCitizenRuntime,createNativeCitizenRuntimeFactory} from '../src/native-citizen-runtime-factory.js';
import {nativeDispatchTransactionQueue,nativeQueueCoreTransactionCompletion} from '../src/deferred-transaction-dispatch.js';
import {nativeStartCoreTransaction} from '../src/core-transaction-start.js';
import {nativeCompleteCoreTransaction} from '../src/core-transaction-completion.js';
import {coreTransactionResetPosition} from '../src/worker-runtime.js';
import {placeFreshNativeResidence} from '../src/native-residential-lifecycle.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
import {nativeRunResidentialWorkers} from '../src/native-residential-workers.js';
import {nativeCoreCanDeliver,nativeCoreDeliver} from '../src/core-transaction-delivery.js';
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

function homesOwner(city,saved=null,workerPrograms=null){
 const sinks=sharedOwner(city),adapter=new NativeCityLotSinks({city,creation,construction,sharedSinks:sinks,frameForLot}),core=sinks.core;core.word17a0=880;core.periods=nativeCorePeriodsFromClock(json('assets/rules/clock.json'));const calls=[];
 const world={registerSignalReceiver(){},runPeriodicRoot(){assert.fail('This lifecycle scenario does not dispatch construction');},place(lotId,tick){calls.push(lotId);const asset=city.nativeUnits.lots.get(lotId).asset;return placeFreshNativeResidence(city,lotId,creation,construction,{fresh:true,creationTick:tick,resetRejectedUnit(){},beforeCreation:(root,runtime)=>adapter.register(lotId,runtime.reference,world),emitEvent(){},unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),asset)});}};
 const owner=new NativeCityResidentialHomes({city,creation,construction,workerPrograms,core,world,sinks:adapter,snapshot:saved});return {owner,adapter,world,calls,core};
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

test('real home worker root retains source instance43, preserves existing clock91 on introduction and cannot populate an empty house',()=>{
 const workers=json('assets/rules/residential-workers.json'),city=make(),asset='a39164d9-f2c144d4';assert.equal(Object.keys(workers.assets).length,10);assert.equal(Object.keys(workers.rules).length,63);assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);
 const original=homesOwner(city);original.owner.reconcile();const saved=original.owner.snapshot(),clock=structuredClone(saved.metadata[0].clocks[0]);
 const restored=make();restored.restore(city.serialize());const next=homesOwner(restored,saved,workers),row=next.owner.periodicUnits()[0];assert.deepEqual(row.profile.periodic,[{rule:'07a49947',sourceInstance:43},{rule:'427e0344',sourceInstance:91}]);assert.deepEqual(next.owner.snapshot().metadata[0].clocks.find(row=>row.sourceInstance===91),clock);assert.equal(row.rules['07a49947'].schedule.rate,30);
 const lot=restored.lots[0],before=restored.serialize(),result=nativeRunResidentialWorkers(restored,lot.id,creation,construction,workers,'07a49947',{currentStamp:slot=>restored.nativeUnits.pool.stamp574(slot)});
 assert.deepEqual(result.trace.map(row=>row.id),['07a49947','616feaa6']);assert.ok(result.trace.every(row=>row.ok===false));assert.equal(restored.serialize(),before,'Original controls/empty source inventory must neither add workers nor create transactions');
 const again=make();again.restore(restored.serialize());const final=homesOwner(again,next.owner.snapshot(),workers);assert.deepEqual(final.owner.snapshot(),next.owner.snapshot());
 const corrupted=structuredClone(next.owner.snapshot());corrupted.metadata[0].clocks=corrupted.metadata[0].clocks.filter(row=>row.sourceInstance!==91);assert.throws(()=>homesOwner(again,corrupted,workers),/construction clock is missing/);
});

test('production factory shares actual home construction clock, Signal/core delivery, saved pending progress and Vehicle handoff',()=>{
 const assets={clock:json('assets/rules/clock.json'),maps,unitSinkBindings:catalogue,residentialCreation:creation,residentialConstruction:construction,residentialRetirement:json('assets/rules/residential-retirement.json'),unitSoundAliases:json('assets/rules/unit-sound-aliases.json'),transportDeliveryProperties:json('assets/rules/transport-delivery-properties.json'),transportEntryAliases:json('assets/traffic/transport-entry-aliases.json'),coreTransportEntries:json('assets/traffic/core-transport-entries.json'),homeCompletion:json('assets/rules/home-completion.json')},shape=json('assets/rules/car-shape-properties.json');
 const entryKeys=Object.keys(shape.entries).filter(key=>shape.entries[key].handler?.value?.[0]===0x54abdf8c).sort((a,b)=>parseInt(a.split(':')[1],16)-parseInt(b.split(':')[1],16));
 const boundary=({core,pool,registry,snapshot})=>{
  const vehicles=snapshot?.vehicles??[],indices=new Map([[0x54abdf8c,core.handlers.length]]),source={handlerIndices:indices,owners:{resolveHandler:identity=>indices.get(identity)??-1}};
  //The original completion/forward/start and Signal bodies execute here.
  //Vehicle startup is this scenario's explicit external boundary; no road
  //movement is asserted by observing the original same-transaction handoff.
  core.handlers.push((id,tx)=>vehicles.push({id,entryIndex:tx.entryIndex,handler:tx.handler}));core.completionHandlers.push(()=>{});
  return{sourceOwners:source,carWorld:{core,pool,entryKeys,entryDefinitions:entryKeys.map(key=>({maxSpeed:shape.entries[key].maxSpeed.value,speedVariance:shape.entries[key].speedVariance.value})),carScenes:()=>[]},
   entryIndex:identity=>entryKeys.findIndex(key=>parseInt(key.split(':')[1],16)===identity),canReach:()=>false,sinkHandlerIndices:()=>[],advanceTick(){},completeTransaction:id=>nativeQueueCoreTransactionCompletion(core,id),
   dispatch:()=>nativeDispatchTransactionQueue(pool.queue,{transactionStamp:id=>core.transactionGenerations[id],unitStamp:slot=>core.unitState584[slot],dispatch:[id=>nativeStartCoreTransaction(core,id,pool.transactions.get(id),{resolveHandler:source.owners.resolveHandler}),id=>nativeCompleteCoreTransaction(core,id,{transactionDefaults:{position:coreTransactionResetPosition,binIndexSize:registry.mapping.resources.length}}),()=>assert.fail('Unexpected cancellation'),(id,target,rule)=>source.owners.deliverTransaction(id,target,rule)]}),
   snapshot:()=>({vehicles:structuredClone(vehicles)}),vehicles,
  };
 };
 const factory=createNativeCitizenRuntimeFactory({assets,createTransport:boundary}),city=make();assert.ok(city.plop({x:0,y:45},'r',0,'a39164d9-f2c144d4').ok);city.terrain={height:()=>37.75};city.nativeTrafficFactory=factory;const runtime=new NativeCitizenRuntime({city,assets,createTransport:boundary});runtime.bridge().attach();
 const root=city.nativeUnits.lots.get(city.lots[0].id).root;assert.equal(root.runtime.phase,'created');assert.equal(runtime.lotSinks.unitForReference(root.runtime.reference).deliveryRules.length,97);assert.equal(runtime.residential.entries.entryKeys.length,342);assert.deepEqual(runtime.residential.entries.entryKeys.slice(0,196),entryKeys);
 const unchanged=city.serialize(),refused=city.nativeTraffic.preflightLotRetirement([city.lots[0].id]);assert.equal(refused.ok,false);assert.equal(refused.reason,'native-retirement-coverage');assert.match(refused.detail,/846eb953/);assert.equal(city.serialize(),unchanged,'Refusing unsupported native removal must preserve all city inventories, flags, maps, targets, transactions and outputs');assert.deepEqual(city.nativeTraffic.preflightLotRetirement([]),{ok:true});
 const lot=city.lots[0],bulldoze=city.bulldoze({x:lot.x,y:lot.y});assert.equal(bulldoze.ok,false);assert.equal(bulldoze.message,refused.message);assert.equal(city.serialize(),unchanged,'The public bulldozer must refuse before changing City lots or native owners');
 const replacement=city.placementPlan({...lot,id:lot.id+1000},true);assert.equal(replacement.ok,false);assert.equal(replacement.message,refused.message);assert.equal(city.serialize(),unchanged,'Auto-demolish must refuse before charging, deleting or replacing an owned home');
 for(let tick=0;tick<2000&&!runtime.residential.world.signal.active.length;tick++)runtime.advanceTick();assert.ok(runtime.residential.world.signal.active.length,'The actual original construction trigger should start its Signal');
 const saved=city.serialize(),next=make();next.terrain={height:()=>37.75};next.nativeTrafficFactory=factory;next.restore(saved);const restored=next.nativeTraffic.citizenRuntime;assert.deepEqual(restored.snapshot(),runtime.snapshot());
 for(let tick=0;tick<200&&!runtime.transport.vehicles.length;tick++){runtime.advanceTick();restored.advanceTick();assert.deepEqual(restored.snapshot(),runtime.snapshot());}
 assert.equal(runtime.transport.vehicles.length,1);assert.equal(runtime.transport.vehicles[0].handler,0x54abdf8c);assert.equal(runtime.residential.world.signal.active.length,0);assert.equal(root.local.get(0xc34ce87f).amount,0);assert.equal(root.localFlags&(1n<<22n),1n<<22n);assert.equal(runtime.residential.homes.cacheWord(root.runtime.reference.slot,91),1);
 const id=runtime.transport.vehicles[0].id;nativeQueueCoreTransactionCompletion(runtime.core,id);runtime.transport.dispatch();assert.equal(runtime.pool.transactions.has(id),false);assert.equal(runtime.residential.world.signal.records.has(id),true,'Original reset common storage persists after its transaction slot is freed');
 const after=make();after.terrain={height:()=>37.75};after.nativeTrafficFactory=factory;after.restore(city.serialize());assert.deepEqual(after.nativeTraffic.snapshot(),runtime.snapshot());
 //An explicit route/arrival boundary exercises resident accounting only.
 //The source is an ACTUAL regional Unit with its existing global stock;
 //the intact original departure creates/loads/sends this resident. No home
 //or global bin is seeded, and this fixture claims no road traversal.
 const source=[...city.nativeHidden.records].find(([,record])=>city.nativeHidden.definitions.assets[record.definition].periodic.some(row=>row.rule==='2d34dc02'));assert.ok(source);runtime.transport.canReach=()=>true;
 const globalBefore=city.nativeGlobals.bins.get(0x9c124fc1).amount,incoming=runtime.immigration.runRule(source[0],'2d34dc02'),immigrant=incoming.trace.flatMap(row=>row.transactions??[])[0];assert.ok(immigrant);assert.equal(city.nativeGlobals.bins.get(0x9c124fc1).amount,globalBefore-1);runtime.transport.dispatch();
 const unit=runtime.lotSinks.unitForReference(root.runtime.reference),definition=runtime.hiddenSinks.definitions[unit.definitionIndex],binding=definition.deliveryBindings.findIndex(row=>row.actionRuleIndex===runtime.registry.ruleIndex(0xed171d40));assert.ok(binding>=0);assert.ok(runtime.core.targetRecords[unit.deliveryRules[binding].targetIndex].capacity>0);assert.equal(nativeCoreCanDeliver(runtime.core,immigrant.id,root.runtime.reference.slot,binding,runtime.residential.providers),true);
 const beforeWorkers=root.local.get(0xc34ce87f);assert.equal(beforeWorkers.amount,0);nativeCoreDeliver(runtime.core,immigrant.id,root.runtime.reference.slot,binding,runtime.residential.providers);assert.equal(root.local.get(0xc34ce87f).amount,beforeWorkers.capacity);assert.equal(unit.boundTransaction,-1);runtime.transport.dispatch();
 const populated=make();populated.terrain={height:()=>37.75};populated.nativeTrafficFactory=factory;populated.restore(city.serialize());assert.deepEqual(populated.nativeTraffic.snapshot(),runtime.snapshot());assert.equal(populated.nativeUnits.lots.get(lot.id).root.local.get(0xc34ce87f).amount,beforeWorkers.capacity);
 //The generic allocation interface must retain the actual non-Vehicle
 //prototype even before its separate source removal lifecycle is enabled.
 const allocated=runtime.residential.world.services(lot.id).createTransaction(0x2eda920c),index=runtime.residential.entries.entryIndex(0x2eda920c);assert.equal(index,223);assert.equal(allocated.entryIndex,index);assert.notEqual(allocated.handler,0x54abdf8c);assert.equal(allocated.bins.bins.size,75);assert.equal(runtime.residential.entries.appearanceForEntry(index),-1);assert.equal(allocated.sourceRuleIndex,-1);
 const generic=make();generic.terrain={height:()=>37.75};generic.nativeTrafficFactory=factory;generic.restore(city.serialize());assert.deepEqual(generic.nativeTraffic.snapshot(),runtime.snapshot());assert.equal(generic.nativeTraffic.citizenRuntime.pool.transactions.get(allocated.id).entryIndex,index);
});
