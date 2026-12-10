import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeWorkerWorld} from '../src/native-worker-world.js';
import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph} from '../src/native-worker-roads.js';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {singleConnectedUnitContext,runUnitRuleChain} from '../src/unit-rules.js';
import {nativeCarShapeInputs,nativeInitializeCarShapeTable} from '../src/car-shape-table.js';
import {nativeCarAdmissionProperties} from '../src/car-admission-properties.js';
import {nativeReferenceCarSpeed} from '../src/car-common-initialization.js';
import {nativeSceneVisualRandomWord} from '../src/scene-visual-random.js';
import {nativeCarActorAllocationPolicy} from '../src/car-actor-allocation.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),home='2c59d37e-e5bc6ecd',plant='b5923139-a8a8d19e';
function setup(){
 const completion=json('assets/rules/home-completion.json'),registration=json('assets/rules/worker-registrations.json'),arrivals=json('assets/rules/worker-arrivals.json'),commuters=json('assets/rules/commuters.json'),definitions=json('assets/rules/destinations.json'),initial=json('assets/rules/resource-init.json');
 const programs=[...Object.values(completion.rules),...Object.values(registration.rules),...Object.values(commuters.rules),...Object.values(arrivals.rules)],properties=[completion.assets[home],arrivals.assets[plant]],ids=[...new Set(programs.flatMap(rule=>[...rule.scopes.global.map(op=>op.resource),...rule.fromBinOperations.filter(op=>op.sourceScopeIndex===3).map(op=>op.sourceResource),...rule.propertyOperations.filter(op=>op.opId===14).flatMap(op=>properties.flatMap(p=>p.keyProperties[op.property.toString(16).padStart(8,'0')]?.slice(0,1)??[]))]))];
 const global=selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),ids),flags=completion.sink['0a810f29'].reduce((value,bit,i)=>completion.sink['0a810f2a'][i]?value|1n<<BigInt(bit):value,0n);
 const context={...completion.assets[home],completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[home]).bins,global,localFlags:flags,boundTransaction:null,emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 const {root}=createNativeUnitTree(json('assets/rules/secondary-units.json'),initial,plant),target=singleConnectedUnitContext(root,{...arrivals.assets[plant],global,completeFloatProperties:true,completeKeyProperties:true,localFlags:524288n,emitEvent:()=>{}});
 // Test-only explicit original event contexts run the recovered source rules.
 // The production world never emits these intake/registration events itself.
 runUnitRuleChain(completion.rules,completion.root,context);runUnitRuleChain(registration.rules,'5ec841a2',target);
 const shapeCatalog=json('assets/rules/car-shape-properties.json'),entryKeys=['40e0c600:66b91bdf'],inputs=nativeCarShapeInputs(shapeCatalog,entryKeys),shapes=nativeInitializeCarShapeTable({shapes:[]},1,inputs.globalProperties,inputs),admission=json('assets/traffic/car-admission-properties.json');
 const roadRegistration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json')),roadWorld=nativeWorkerRoadGraph([{id:6,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:500,y:0}}],roadRegistration,json('assets/roads/traffic-runtime.json'),()=>0);
 const sinkIds=commuters.rules['751b1a2c'].transports.map(row=>row.sink),unit={flags204:0},unavailable=()=>{throw Error('This startup-only test has no public routing/arrival provider');},owners={resolveHandler:key=>key===0x54abdf8c?0:-1,unitStamp:slot=>slot===7?19:0,canReach:()=>true,transactionUnit:()=>unit,unitReference:()=>[7,19],unitForIndex:()=>unit,unitForReference:()=>unit,resolveUnitScene:unavailable,resolveUnitSceneForUnit:unavailable,entryProperties:()=>nativeCarAdmissionProperties(admission,'entries',entryKeys[0],'simulation'),resolveEntry:unavailable,sinkForIndex:index=>({identity:sinkIds[index],properties:nativeCarAdmissionProperties(admission,'sinks',sinkIds[index].toString(16).padStart(8,'0'),'visual')}),notifySink:()=>{},transactionUnitIndex:()=>7,visualUnitForIndex:()=>unit,consumeSpawnPose:()=>null,resourceIdentity:unavailable,contextForSink:unavailable,reservationCounter:unavailable,notifyRouteChange:unavailable};
 const core={busy:0,handlers:[],observers:[],completionHandlers:[],completionObservers:[],transactionGenerations:[],suppressDeferredByte:0,word17a0:0,word1904:0,stream:{write:()=>true}},random={word:7};
 const world=new NativeWorkerWorld({definitions,rules:commuters.rules,shapeCatalog,shapes,entryKeys,sinkIds,sharedRandom:random,owners,core,sceneCore:{isReady:()=>false,getValue:unavailable},roadWorld,unitPathState:{sourceStates:new Map()},binIndexSize:unavailable});core.handlers.push((id,tx)=>world.start(id,tx));core.completionHandlers.push(id=>world.completeHandler(id));
 return {world,context,core,random,commuters,target};
}
const source={reference:{slot:7,stamp:19},ruleIndex:0,entryIndex:0,tick:50,position:[11,22,33]};
test('world starts genuine accounted worker transactions with captured defaults, real speed properties and owned visual rows',()=>{
 const {world,context,random,commuters}=setup(),before=context.local.get(0xc34ce87f).amount,expectedRandom={...random};
 assert.equal(world.carScene(),null);const result=world.depart(commuters.rules['751b1a2c'],context,source);assert.equal(result.applied,7);assert.equal(world.actors.size,0);assert.equal(world.visualRows.size,0);
 world.dispatch();assert.equal(world.pool.queue.length,0);assert.equal(world.actors.size,7);assert.equal(world.visualRows.size,7);
 for(const tx of result.transactions){const common=world.handler.records.get(tx.id),actor=world.actors.get(tx.id);assert.equal(common.maxSpeed,nativeReferenceCarSpeed(12,2,{slot:tx.id,stamp:tx.stamp}));assert.deepEqual(common.position,source.position);assert.deepEqual(common.direction,[0,1,0]);assert.deepEqual(actor.sourceReference,[0xffffffff,0xffffffff]);assert.deepEqual(actor.allocationPolicy,{format:1,id:nativeCarActorAllocationPolicy.id});assert.deepEqual(actor.rows,Array.from({length:12},()=>[-1,0,0]));assert.deepEqual(actor.curveSamples,Array(10).fill(0));assert.equal(world.visualRows.get(tx.id).field0,nativeSceneVisualRandomWord(expectedRandom));}
 assert.equal(random.word,expectedRandom.word);assert.equal(context.local.get(0xc34ce87f).amount+result.transactions.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),before);
 const scene=world.carScene(),saved=JSON.stringify([...world.pool.transactions].map(([id,tx])=>[id,tx.stamp,[...tx.bins.bins]])),seed=random.word;assert.equal(scene.owner,world);assert.equal(scene.visibleIds.length,7);assert.equal(scene.getActor(result.transactions[0].id),world.actors.get(result.transactions[0].id));
 for(let i=0;i<90;i++)world.carScene();assert.equal(random.word,seed);assert.equal(JSON.stringify([...world.pool.transactions].map(([id,tx])=>[id,tx.stamp,[...tx.bins.bins]])),saved);
});
test('a stale source reference fails before consuming real worker/job inventories or producing actors',()=>{
 const {world,context,commuters}=setup(),before=[...context.local.bins].map(([id,bin])=>[id,{...bin}]),global=[...context.global.bins].map(([id,bin])=>[id,{...bin}]);
 assert.throws(()=>world.depart(commuters.rules['751b1a2c'],context,{...source,reference:{slot:7,stamp:18}}),/Live actual source/);assert.deepEqual([...context.local.bins],before);assert.deepEqual([...context.global.bins],global);assert.equal(world.pool.transactions.size,0);assert.equal(world.carScene(),null);
});

test('Vehicle startup resolves shared construction and immigration transactions through the registered source-rule index',()=>{
 const {world,context,commuters}=setup();
 const result=world.depart(commuters.rules['751b1a2c'],context,source),lookups=[];
 world.owners.ruleForIndex=index=>{lookups.push(index);assert.equal(index,source.ruleIndex);return commuters.rules['751b1a2c'];};
 for(const transaction of result.transactions)delete transaction.rule;
 world.dispatch();
 assert.equal(world.actors.size,result.applied);
 assert.deepEqual(lookups,Array(result.applied).fill(source.ruleIndex));
});
