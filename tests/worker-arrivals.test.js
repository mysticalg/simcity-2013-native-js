import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {singleConnectedUnitContext,runUnitRuleChain} from '../src/unit-rules.js';
import {runWorkerDeparture,createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const initial=json('assets/rules/resource-init.json'),completion=json('assets/rules/home-completion.json'),registration=json('assets/rules/worker-registrations.json'),worker=json('tests/fixtures/native-worker-departure.json'),arrival=json('assets/rules/worker-arrivals.json');
const home='2c59d37e-e5bc6ecd',plant='b5923139-a8a8d19e';

test('source-backed home completion, departure and explicit workplace arrival conserve all seven workers through the entire immediate arrival chain',()=>{
 assert.equal(Object.keys(arrival.rules).length,78);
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
 for(const [i,tx]of sent.transactions.entries()){
  place.agent=tx.bins;place.boundTransaction=tx;
  assert.equal(tx.bins.get(0xc86636f4).amount,1);
  const result=runUnitRuleChain(arrival.rules,'79efca71',place);
  assert.equal(result.trace[0].id,'79efca71');assert.equal(result.trace.at(-1).nextRule,'00000000');
  assert.ok(result.trace.some(row=>row.id==='c85dc997'&&row.ok));
  assert.equal(tx.bins.get(0xc86636f4).amount,0);
  assert.equal(place.local.get(0x1fd156b6).amount,i+1,'native total-workers accounting');
  assert.equal(place.local.get(0xb1731656).amount,6-i);
  const carried=sent.transactions.reduce((n,car)=>n+car.bins.get(0xc86636f4).amount,0);
  assert.equal(homeContext.local.get(0xc34ce87f).amount+carried+place.local.get(0x6ccc3a0f).amount+place.local.get(0x6106b1cb).amount,40);
 }
 assert.equal(place.local.get(0x6ccc3a0f).amount,1);
 assert.equal(place.local.get(0x6106b1cb).amount,6,'the unchanged native branch accounts surplus workers separately');
 assert.equal(pool.transactions.size,7,'arrival accounting does not stand in for actor retirement');
});
