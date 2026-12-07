import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
import {createFreshNativeResidence,allocateFreshNativeResidence,nativeResidentialRuleContext,nativeResidentialPlacementEligibility} from '../src/native-residential-lifecycle.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
import {runNativeResidentialConstruction,nativeResidentialConstructionContext} from '../src/native-residential-construction.js';
import {countUnitRule} from '../src/unit-rules.js';
import {NativeGenerationPool} from '../src/zoning-pools.js';
import {createTransactionInventory} from '../src/transactions.js';
import {nativeConstructCommonAgent,nativeInitializeCarCommonAgent,nativeResetCommonAgent} from '../src/car-common-initialization.js';
import {nativeStartCoreTransaction} from '../src/core-transaction-start.js';
import {nativeCoreCanDeliver,nativeCoreDeliver} from '../src/core-transaction-delivery.js';
import {nativeRefreshCoreUnitSinks} from '../src/core-sink-refresh.js';
import {nativeForwardCoreTransaction} from '../src/core-transaction-forward.js';
import {nativeQueueCoreTransactionCompletion,nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';
import {nativeSendRuleTransaction,nativeQueueBoundRuleTransaction} from '../src/residential-construction-actions.js';
import {nativeInitializeSignalTransport,nativeUpdateSignalTransport,nativeRegisterSignalReceiver} from '../src/signal-transport.js';
import {nativeAdvanceTransportLifetime} from '../src/transport-lifetime-advance.js';
import {nativeTransportInventoryDeliveryByte} from '../src/transport-delivery-properties.js';
import {commonAgentInitialPosition,commonAgentInitialDirection} from '../src/worker-runtime.js';
const json=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url))),creation=json('assets/rules/residential-create.json'),maps=json('assets/rules/residential-maps.json');
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(site=>site.key==='CapeTrinity:1027');
const units={secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},globals={selected,declarations:json('assets/rules/global-bins.json')},bootstrap={key:site.key,snapshot:json('assets/'+site.file)};
const input=await loadNativeCityMaps(maps,site.key,async file=>{const bytes=readFileSync(new URL('../assets/'+file,import.meta.url));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);});
const mapBootstrap={key:site.key,fields:input.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:input.baselines.get(field.resource)}))};
const make=()=>new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{nativeUnitDefinitions:units,nativeGlobalDefinitions:globals,nativeGlobalBootstrap:bootstrap,nativeMapDefinitions:maps,nativeMapBootstrap:mapBootstrap,roadTypes:json('assets/roads/catalog.json'),trafficRules:json('assets/roads/traffic-runtime.json'),roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-800,y:0},b:{x:800,y:0}}]});
const asset='2c59d37e-e5bc6ecd';
function supplied(events=[]){return{fresh:true,creationTick:880,emitEvent:(event,meta)=>events.push({event,meta}),unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),asset)};}

test('whole original postallocation home creation runs on actual City-owned bins, maps and queued state',()=>{
 const city=make();assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],root=city.nativeUnits.lots.get(lot.id).root,events=[];
 assert.equal(root.localFlags,undefined);const result=allocateFreshNativeResidence(city,lot.id,creation,supplied(events));
 assert.equal(result.ok,true);assert.deepEqual(result.programs.map(program=>program.root),[...creation.assets[asset].canCreateRegistrations,...creation.assets[asset].registrations].map(row=>row.rule));
 assert.equal(root.runtime.phase,'created');assert.equal(root.runtime.creationTick,880);assert.equal(root.runtime.propertySelector,0xebacef66);assert.equal(root.localFlags&(1n<<13n),1n<<13n);assert.equal(root.localFlags&(1n<<30n),1n<<30n);assert.equal(root.local.get(0xebacef66).amount,1);assert.equal(root.local.get(0xc34ce87f).amount,0);
 assert.ok(city.nativeUnits.events.some(event=>event.slot===10&&event.unit.slot===root.runtime.reference.slot&&event.unit.stamp===root.runtime.reference.stamp));
 const context=nativeResidentialRuleContext(city,lot.id,creation,supplied());assert.equal(context.context.local,root.local);assert.equal(context.context.global,city.nativeGlobals.bins);assert.equal(context.context.unitMaps.fields,city.nativeMaps.fields);assert.equal(context.context.localFlags,root.localFlags);
 const saved=city.serialize(),restored=make();restored.restore(saved);assert.equal(restored.serialize(),saved);assert.equal(restored.nativeUnits.lots.get(lot.id).root.runtime.phase,'created');assert.throws(()=>createFreshNativeResidence(restored,lot.id,creation,supplied()),/fresh native residence/);
 assert.equal(typeof nativeResidentialPlacementEligibility(restored,lot.id,creation,supplied()).ok,'boolean');
});

test('a later unsupported creation record cannot leave partial live City state or skip a root',()=>{
 const city=make();assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],before=city.serialize(),unknown=structuredClone(creation),last=unknown.assets[asset].registrations.at(-1).rule;unknown.rules[last].raw[1]=0x4000;
 assert.throws(()=>allocateFreshNativeResidence(city,lot.id,unknown,supplied()),/Unsupported native/);assert.equal(city.serialize(),before);
});
test('fresh City-owned Unit allocation supplies original lifetime stamps and preserves them across reload',()=>{
 const city=make();assert.ok(city.nativeUnits.pool);assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],services=supplied();delete services.reference;delete services.currentStamp;
 const result=allocateFreshNativeResidence(city,lot.id,creation,services);assert.equal(result.ok,true);const root=city.nativeUnits.lots.get(lot.id).root;assert.deepEqual(root.runtime.reference,{slot:0,stamp:1});assert.equal(city.nativeUnits.pool.stamp574(0),1);assert.equal(city.nativeUnits.pool.stamp584(0),1);assert.equal(root.runtime.creationTick,880);assert.equal(root.local.get(0xc34ce87f).amount,0);
 const saved=city.serialize(),restored=make();restored.restore(saved);assert.equal(restored.serialize(),saved);assert.equal(restored.nativeUnits.pool.resolve(root.runtime.reference),0);assert.throws(()=>allocateFreshNativeResidence(restored,lot.id,creation,services),/Fresh single-node/);
 const bad=JSON.parse(saved);bad.nativeUnits.unitPool.stamps574[0]=2;assert.throws(()=>restored.restore(JSON.stringify(bad)),/reference differs/);
});

test('actual City home reaches source Vacant state through genuine construction Signal deliveries without seeding workers',()=>{
 const city=make(),soundEvents=[];assert.ok(city.plop({x:0,y:45},'r',0,asset).ok);const lot=city.lots[0],services=supplied();services.dispatchSoundEvent=(event,meta)=>soundEvents.push({event,meta});assert.ok(allocateFreshNativeResidence(city,lot.id,creation,services).ok);
 const construction=json('assets/rules/residential-construction.json'),profile=construction.assets[asset],root=city.nativeUnits.lots.get(lot.id).root,start=construction.rules[profile.periodic[0].rule],signalBinding=profile.bindings.find(row=>row.sink==='9654c8ab'),ids=Object.keys(construction.rules),ruleIndex=id=>ids.indexOf(id),pool=new NativeGenerationPool(),defaults={position:commonAgentInitialPosition,direction:commonAgentInitialDirection},common=new Map(),initialized=[],signal={records:common,initialized,active:initialized,delivered:0,advanced:0},registry=new Map(),ref=root.runtime.reference;
 // These are explicit registered core-interface owners for this bounded City
 // integration scenario. The Unit allocation ref/registry numbering and caller
 // clock are supplied interfaces, not a claim of full original city scheduling.
 const core={transactions:new Map(),transactionPool:pool,transactionGenerations:[],unitState574:Array(ref.slot+1).fill(ref.stamp),unitState584:Array(ref.slot+1).fill(ref.stamp),units:[],deferred:[],suppressDeferredByte:0,allowUnknownHandlerByte:0,busy:0,word17a0:root.runtime.creationTick,word1904:root.runtime.creationTick,stream:{write:()=>true},handlers:[],completionHandlers:[],forwardObservers:[],observers:[],deliveryObservers:[],ruleObservers:[],targetRecords:[{sinkIndex:0,capacity:0,limit10:0}]};
 const unit={definitionIndex:0,activeByte:profile.initialActiveByte,boundTransaction:-1,binChanges:0,deliveryRules:Array.from({length:profile.totalBindingCount},()=>({targetIndex:-1,instanceIndex:-1})),ruleInstances:[]};core.units[ref.slot]=unit;unit.deliveryRules[signalBinding.bindingIndex].targetIndex=0;
 const bindings=Array(profile.totalBindingCount);bindings[signalBinding.bindingIndex]={...signalBinding,sinkIndex:0,actionRuleIndex:ruleIndex(signalBinding.rule)};
 const entry=construction.transports[start.transportId.toString(16)],deliveryByte=nativeTransportInventoryDeliveryByte({get:()=>entry.deliveryProperty.simulation},()=>({get:()=>entry.deliveryProperty.visual})),key=ref.slot+':'+ref.stamp,random={word:123456789},handedToVehicle=[];
 nativeRegisterSignalReceiver(registry,key,0);
 Object.assign(services,{boundTransaction:()=>unit.boundTransaction<0?null:core.transactions.get(unit.boundTransaction),setBoundTransaction:transaction=>{unit.boundTransaction=transaction?.id??-1;},requestCompletion:id=>nativeQueueCoreTransactionCompletion(core,id),createTransaction:resource=>{const handle=pool.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16),transaction={...createTransactionInventory(construction,resource),id,stamp,entryIndex:0,sourceRuleIndex:-1,sourceUnit:ref.slot,sourceStamp:ref.stamp,reference10:[ref.slot,ref.stamp],position:[lot.x,lot.y,0],createdTick:core.word17a0,handlerIndex:-1};core.transactions.set(id,transaction);core.transactionGenerations[id]=stamp;return transaction;},sendTransaction:(id,rule)=>nativeSendRuleTransaction(core,id,ruleIndex(rule.id),rule),forwardTransaction:(id,rule)=>nativeQueueBoundRuleTransaction(core,id,ref.slot,ruleIndex(rule.id))});
 const context=()=>nativeResidentialConstructionContext(city,lot.id,creation,construction,services).context;
 const providers={unitDefinition:()=>({deliveryBindings:bindings}),sinkDefinition:()=>construction.sinks['9654c8ab'],transportDefinition:()=>({transferInventoryByte:deliveryByte}),createRuleInstance:(unit,index)=>{unit.ruleInstances.push(index);return unit.ruleInstances.length-1;},ruleDefinition:index=>construction.rules[ids[index]],ruleEligible:(unit,index,rule)=>countUnitRule(rule,context()).count>0,executeUnitRule:(index,instance)=>runNativeResidentialConstruction(city,lot.id,creation,construction,ids[unit.ruleInstances[instance]],services),sinkCapacity:(index,sink,binding)=>{const bin=root.local.get(binding.keyResource);return bin.capacity-bin.amount;}};
 providers.refreshUnitSinks=index=>nativeRefreshCoreUnitSinks(core,index,false,providers);
 const signalProviders={initializeCommon:(id,tx)=>nativeInitializeCarCommonAgent(signal,id,tx,{rule:construction.rules[ids[tx.sourceRuleIndex]],definitionForEntry:()=>({maxSpeed:entry.maxSpeed,speedVariance:entry.properties['0a2f86e5']}),sinkIndex:id=>id===0x9654c8ab?0:-1,transactionReference:id=>({slot:id,stamp:core.transactions.get(id).stamp}),resolveTransactionReference:ref=>core.transactions.get(ref.slot)?.stamp===ref.stamp?ref.slot:-1,randomState:random}),sourceReceivers:tx=>tx.reference10[0]===ref.slot&&tx.reference10[1]===ref.stamp?registry.get(key)??null:null,transaction:id=>core.transactions.get(id),sourceUnit:tx=>tx.reference10[0]===ref.slot&&tx.reference10[1]===ref.stamp?{definitionPointer:1,inactiveByte:profile.initialInactiveByte}:null,sink:()=>({sinkIndex:0,unitIndex:ref.slot,ruleIndex:signalBinding.bindingIndex}),canDeliver:(...args)=>nativeCoreCanDeliver(core,...args,providers),deliver:(...args)=>nativeCoreDeliver(core,...args,providers),advanceDestination:(id,common)=>nativeAdvanceTransportLifetime(id,common,{ruleForTransaction:id=>construction.rules[ids[core.transactions.get(id).sourceRuleIndex]],sinkIndex:identity=>identity===0x9654c8ab?0:-1,randomState:random,complete:id=>nativeQueueCoreTransactionCompletion(core,id),fail:()=>assert.fail('Unexpected failed construction lifetime')})};
 core.handlers.push((id,transaction)=>{if(!common.has(id))common.set(id,nativeConstructCommonAgent(defaults));nativeInitializeSignalTransport(signal,id,transaction,signalProviders);},(id,transaction)=>handedToVehicle.push(transaction));core.completionHandlers.push(id=>nativeResetCommonAgent(signal,id,defaults),()=>assert.fail('Unexpected Vehicle completion'));
 const forward={ruleForIndex:index=>construction.rules[ids[index]],resolveHandler:identity=>identity===0x34f64dcd?0:identity===0x54abdf8c?1:-1,unitReference:index=>index===ref.slot?ref:{slot:-1,stamp:0xffffffff},unitPosition:()=>[lot.x,lot.y,0],completeTransaction:()=>assert.fail('Construction transaction unexpectedly completed'),ruleJournalWord:identity=>identity,selectEntry:()=>0};
 const dispatch=()=>nativeDispatchTransactionQueue(core.deferred,{transactionStamp:id=>core.transactionGenerations[id],unitStamp:index=>core.unitState584[index],dispatch:[id=>nativeStartCoreTransaction(core,id,core.transactions.get(id),{resolveHandler:forward.resolveHandler}),()=>assert.fail('Unexpected terminal completion'),()=>assert.fail('Unexpected cancellation'),(id,target,index)=>nativeForwardCoreTransaction(core,id,target,index,forward)]});
 const workersBefore=root.local.get(0xc34ce87f).amount;assert.equal(workersBefore,0);runNativeResidentialConstruction(city,lot.id,creation,construction,start.id,services);dispatch();assert.equal(signal.active.length,1);assert.equal(core.transactions.size,1);
 for(let tick=0;tick<100&&!handedToVehicle.length;tick++){core.word17a0++;nativeUpdateSignalTransport(signal,1,signalProviders);dispatch();}
 assert.equal(signal.delivered,root.local.get(0x568282eb).capacity);assert.equal(root.local.get(0x568282eb).amount,4);assert.equal(handedToVehicle.length,1);assert.equal(signal.active.length,0);assert.equal(handedToVehicle[0].bins.get(start.transportId).amount,1);assert.equal(root.local.get(start.transportId).amount,0);assert.equal(root.localFlags&(1n<<16n),0n);assert.equal(root.localFlags&(1n<<22n),1n<<22n);assert.equal(root.localFlags&(1n<<30n),1n<<30n);assert.equal(root.local.get(0xc34ce87f).amount,workersBefore);assert.equal(soundEvents.length>0,true);
 const saved=city.serialize(),restored=make();restored.restore(saved);assert.equal(restored.serialize(),saved);assert.equal(restored.nativeUnits.lots.get(lot.id).root.localFlags,root.localFlags);
});
