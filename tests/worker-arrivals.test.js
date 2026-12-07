import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {singleConnectedUnitContext,runUnitRuleChain,countUnitRule} from '../src/unit-rules.js';
import {runWorkerDeparture,createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
import {nativeAttemptCarArrival} from '../src/car-arrival.js';
import {nativeCarReserveOnRoad} from '../src/car-route-reservations.js';
import {sinkAdmission} from '../src/sink-admission.js';
import {nativeTransportInventoryDeliveryByte,nativeTransportDeliveryProperties} from '../src/transport-delivery-properties.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const initial=json('assets/rules/resource-init.json'),completion=json('assets/rules/home-completion.json'),registration=json('assets/rules/worker-registrations.json'),worker=json('tests/fixtures/native-worker-departure.json'),arrival=json('assets/rules/worker-arrivals.json');
const home='2c59d37e-e5bc6ecd',plant='b5923139-a8a8d19e';

test('every catalogue W1 destination retains its actual arrival root and complete typed building operands',()=>{
 const catalog=json('assets/catalog.json'),destinations=json('assets/rules/destinations.json');let count=0;
 for(const asset of catalog){
  const bindings=(destinations.bindings[asset.id]??[]).filter(row=>['1bb6f93b','f880afab'].includes(row.sink));
  if(!bindings.length)continue;count++;
  assert.deepEqual(arrival.bindings[asset.id],bindings,asset.id);
  const operands=arrival.assets[asset.id];assert.ok(operands?.floatProperties&&operands.keyProperties,asset.id);
  for(const binding of bindings)assert.ok(arrival.rules[binding.rule],`${asset.id}: ${binding.rule}`);
 }
 assert.equal(count,95);assert.equal(Object.keys(arrival.assets).length,count);
 for(const category of ['c','i'])for(const asset of catalog.filter(a=>a.category===category))assert.ok(arrival.bindings[asset.id].some(row=>['b948a9a1','c76a1165'].includes(row.rule)),asset.id);
 for(const rule of Object.values(arrival.rules)){
  if(rule.transports.length)continue;
  for(const next of [rule.onSuccessRule,rule.onFailRule])if(!['00000000','ffffffff'].includes(next))assert.ok(arrival.rules[next],`${rule.id} -> ${next}`);
 }
});

test('source-backed home completion, departure and explicit workplace arrival conserve all seven workers through the entire immediate arrival chain',()=>{
 assert.equal(Object.keys(arrival.rules).length,83);
 assert.equal(arrival.source.sha256,completion.source.sha256);
 const rules=[...Object.values(completion.rules),...Object.values(registration.rules),...Object.values(worker.rules),...Object.values(arrival.rules)];
 const properties=arrival.assets[plant];
 const ids=[...new Set(rules.flatMap(r=>[...r.scopes.global.map(o=>o.resource),...r.fromBinOperations.filter(o=>o.sourceScopeIndex===3).map(o=>o.sourceResource),...r.propertyOperations.filter(o=>o.opId===14).flatMap(o=>[completion.assets[home],properties].flatMap(p=>p.keyProperties[o.property.toString(16).padStart(8,'0')]?.slice(0,1)??[]))]))];
 const global=selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),ids);
 const flags=completion.sink['0a810f29'].reduce((n,b,i)=>completion.sink['0a810f2a'][i]?n|(1n<<BigInt(b)):n,0n);
 const homeContext={...completion.assets[home],completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[home]).bins,global,localFlags:flags,boundTransaction:null,emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 const {root}=createNativeUnitTree(json('assets/rules/secondary-units.json'),initial,plant);
 const place=singleConnectedUnitContext(root,{...properties,completeFloatProperties:true,completeKeyProperties:true,global,localFlags:524288n,emitEvent:()=>{},unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),plant),uiEventState:{suppressed:false,unitRef:{slot:11,stamp:19},selectedUnitRef:null}});
 runUnitRuleChain(completion.rules,completion.root,homeContext);runUnitRuleChain(registration.rules,'5ec841a2',place);
 assert.equal(homeContext.local.get(0xc34ce87f).amount,40);assert.equal(place.local.get(0xb1731656).amount,7);
 const pool=createWorkerTransactionQueue();
 // Explicit invocation/reachability/destination boundary, not a moving-city
 // trace. Nothing here claims actor attachment, travel or return cleanup.
 const sent=runWorkerDeparture(worker.rules['751b1a2c'],homeContext,{definitions:{format:1,transports:{'66b91bdf':worker.prototype}},pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true});
 assert.equal(sent.applied,7);
 const modes=json('assets/rules/transport-delivery-properties.json'),entry='40e0c600:66b91bdf',transferInventoryByte=nativeTransportInventoryDeliveryByte(nativeTransportDeliveryProperties(modes,entry,'simulation'),()=>nativeTransportDeliveryProperties(modes,entry,'visual'));
 assert.equal(transferInventoryByte,0,'the installed car uses the bound transaction instead of automatically copying its bins');
 const sink=json('assets/rules/destinations.json').sinks['1bb6f93b'];place.simulating=true;
 const admission=sinkAdmission(sink,place,0x54abdf8c);assert.equal(admission.capacity,7,JSON.stringify(admission));
 // Explicit invocation and registered ordinal fixture, still not a route or
 // city scheduler. Completion has its own actual core deferred queue; it does
 // not delete these transactions or pretend their startup queue was processed.
 const unit={definitionIndex:0,activeByte:1,boundTransaction:-1,binChanges:0,deliveryRules:[{targetIndex:0,instanceIndex:0}],ruleInstances:[0]},core={busy:0,units:[],transactions:pool.transactions,transactionGenerations:[],unitState574:[],word17a0:0,word1904:0,status400:0,suppressDeferredByte:0,deferred:[],targetRecords:[{sinkIndex:0,unitIndex:11,ruleIndex:0,capacity:admission.capacity,limit10:0}],ruleObservers:[],deliveryObservers:[],stream:{write:()=>true}};
 core.units[11]=unit;core.unitState574[11]=2;
 for(const tx of sent.transactions){tx.entryIndex=0;core.transactionGenerations[tx.id]=tx.stamp;}
 const counter={directionByte:0,amount:0},routeContext={directional:[[{count:1,records:[{parameter:.5,key:0}]}],[{count:0,records:[]}]],searching105:0},actors=sent.transactions.map(()=>({flags:0,controlByte:8,resourceBudget:1,reservations:[]}));
 const reservationOwners={reservationTarget:key=>core.targetRecords[key],reservationCounter:key=>{assert.equal(key,0);return counter;}};
 for(const actor of actors)assert.equal(nativeCarReserveOnRoad({identity30:0x54abdf8c,leftHandTraffic:false,pathStates:[{flags:0}]},routeContext,actor,0,0,0,1,true,reservationOwners),.5);
 assert.equal(counter.amount,7);
 let currentResult;
 const bindContext=()=>{const tx=pool.transactions.get(unit.boundTransaction);assert.ok(tx,'the original core bound a live transaction');place.boundTransaction=tx;place.agent=tx.bins;return place;};
 const coreDelivery={unitDefinition:index=>{assert.equal(index,0);return {deliveryBindings:[{sinkIndex:0,actionRuleIndex:0}]};},sinkDefinition:index=>{assert.equal(index,0);return sink;},transportDefinition:index=>{assert.equal(index,0);return {transferInventoryByte};},ruleDefinition:index=>{assert.equal(index,0);return arrival.rules['79efca71'];},ruleEligible:(value,index,rule)=>{assert.equal(value,unit);assert.equal(index,0);return countUnitRule(rule,bindContext()).count>0;},executeUnitRule:(index,instance)=>{assert.deepEqual([index,instance],[11,0]);currentResult=runUnitRuleChain(arrival.rules,'79efca71',bindContext());},sinkCapacity:()=>sinkAdmission(sink,place,0x54abdf8c).capacity};
 for(const [i,tx]of sent.transactions.entries()){
  assert.equal(tx.bins.get(0xc86636f4).amount,1);
  const arrived=nativeAttemptCarArrival(actors[i],{sinkIndex:0},tx.id,{...reservationOwners,contextForSink:()=>routeContext,notifyRouteChange:()=>{},coreState:core,coreDelivery});
  assert.equal(arrived,true);const result=currentResult;place.boundTransaction=null;delete place.agent;
  assert.equal(result.trace[0].id,'79efca71');assert.equal(result.trace.at(-1).nextRule,'00000000');
  assert.ok(result.trace.some(row=>row.id==='c85dc997'&&row.ok));
  assert.equal(tx.bins.get(0xc86636f4).amount,0);
  assert.equal(place.local.get(0x1fd156b6).amount,i+1,'native total-workers accounting');
  assert.equal(place.local.get(0xb1731656).amount,6-i);
  const carried=sent.transactions.reduce((n,car)=>n+car.bins.get(0xc86636f4).amount,0);
  assert.equal(homeContext.local.get(0xc34ce87f).amount+carried+place.local.get(0x6ccc3a0f).amount+place.local.get(0x6106b1cb).amount,40);
  assert.equal(counter.amount,6-i);assert.equal(actors[i].resourceBudget,1);assert.equal(actors[i].reservations.length,0);assert.equal(unit.boundTransaction,-1);
  assert.equal(core.deferred.length,i+1);assert.deepEqual(core.deferred[i],{kind:1,transaction:tx.id,stamp:tx.stamp,ruleIndex:-1,targetUnit:-1,targetStamp:0});
 }
 assert.equal(place.local.get(0x6ccc3a0f).amount,1);
 assert.equal(place.local.get(0x6106b1cb).amount,6,'the unchanged native branch accounts surplus workers separately');
 assert.equal(pool.transactions.size,7,'arrival accounting does not stand in for actor retirement');
 assert.equal(core.targetRecords[0].capacity,0,'the actual sink refresh consumes the changed original bin/flag admission state');
});
