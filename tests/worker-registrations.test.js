import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {singleConnectedUnitContext,runUnitRuleChain} from '../src/unit-rules.js';
import {runWorkerDeparture,createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';
const bytes=p=>readFileSync(new URL('../'+p,import.meta.url)),json=p=>JSON.parse(bytes(p));
const registration=json('assets/rules/worker-registrations.json'),completion=json('assets/rules/home-completion.json'),initial=json('assets/rules/resource-init.json');
const worker=json('tests/fixtures/native-worker-departure.json'),definitions={format:1,transports:{'66b91bdf':worker.prototype}};
const homeAsset='2c59d37e-e5bc6ecd',plant='b5923139-a8a8d19e';
function globalInventory(){
 const rules=[...Object.values(completion.rules),...Object.values(registration.rules),...Object.values(worker.rules)],properties=completion.assets[homeAsset];
 const ids=[...new Set(rules.flatMap(r=>[...r.scopes.global.map(op=>op.resource),...r.fromBinOperations.filter(op=>op.sourceScopeIndex===3).map(op=>op.sourceResource),...r.propertyOperations.filter(op=>op.opId===14).flatMap(op=>properties.keyProperties[op.property.toString(16).padStart(8,'0')]?.slice(0,1)??[])]))];
 return selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),ids);
}
function workplace(global,flags=524288n){
 const {root}=createNativeUnitTree(json('assets/rules/secondary-units.json'),initial,plant);
 return singleConnectedUnitContext(root,{global,floatProperties:initial.assets[plant].floatProperties,completeFloatProperties:true,localFlags:flags});
}

test('recovered workplace registration preserves actual attached roots, windows and zero-base property outputs',()=>{
 assert.equal(registration.initializationSha256,createHash('sha256').update(bytes('assets/rules/resource-init.json')).digest('hex'));
 assert.equal(Object.keys(registration.assets).length,86);assert.equal(Object.keys(registration.rules).length,8);
 assert.deepEqual(registration.assets[plant].map(b=>b.rule),['5ec841a2','1352cc9e']);
 assert.equal(registration.rules['31793811'].scopes.global[0].output,0);
 assert.equal(registration.rules['31793811'].propertyOperations.find(op=>op.opId===10).property,0x0dc1db39);
 for(const root of registration.roots){const global=globalInventory(),context=workplace(global),before=global.get(0xb1731656).amount;
  const result=runUnitRuleChain(registration.rules,root,context);
  assert.equal(result.trace.length,4);assert.equal(result.trace.at(-1).reason,'missing-dynamic-bin','native turbine has no worker contribution bins');
  assert.equal(context.local.get(0xb1731656).amount,7);assert.equal(global.get(0xb1731656).amount-before,7);
  const repeat=runUnitRuleChain(registration.rules,root,context);assert.equal(repeat.trace.length,2);assert.equal(global.get(0xb1731656).amount-before,7,'native one-shot gate prevents repeated capacity additions');
 }
 const global=globalInventory();assert.equal(runUnitRuleChain(registration.rules,'5ec841a2',workplace(global,0n)).trace.length,1);assert.equal(global.get(0xb1731656).amount,0,'closed workplace cannot register capacity');
});

test('native home completion and workplace registration supply a combined worker departure without hand-seeded worker or job amounts',()=>{
 const global=globalInventory(),properties=completion.assets[homeAsset];
 const flags=completion.sink['0a810f29'].reduce((value,bit,i)=>completion.sink['0a810f2a'][i]?value|(1n<<BigInt(bit)):value,0n);
 const context={...properties,completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[homeAsset]).bins,global,localFlags:flags,boundTransaction:null,emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 assert.equal(context.local.get(0xc34ce87f).amount,0);assert.equal(global.get(0xb1731656).amount,0);
 runUnitRuleChain(completion.rules,completion.root,context);runUnitRuleChain(registration.rules,'5ec841a2',workplace(global));
 const pool=createWorkerTransactionQueue();
 // Explicit reachability boundary: this checks the genuine population and
 // capacity accounting, not route construction, actor motion or arrival.
 const result=runWorkerDeparture(worker.rules['751b1a2c'],context,{definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true});
 assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.applied,7);assert.equal(result.transactions.length,7);
 assert.equal(context.local.get(0xc34ce87f).amount,33);assert.equal(global.get(0xb1731656).amount,0);
 assert.equal(result.transactions.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0)+context.local.get(0xc34ce87f).amount,40);
 const started=[];
 nativeDispatchTransactionQueue(pool.queue,{transactionStamp:id=>pool.transactions.get(id)?.stamp,unitStamp:()=>{throw Error('Worker startup does not inspect target-unit lifetime');},dispatch:[id=>started.push(pool.transactions.get(id)),...Array.from({length:3},()=>()=>{throw Error('Unexpected worker startup dispatch kind');})]});
 assert.deepEqual(started.map(tx=>tx.id),result.transactions.map(tx=>tx.id));assert.equal(pool.queue.length,0);assert.equal(pool.transactions.size,7,'dispatching startup does not retire carried workers');
});
