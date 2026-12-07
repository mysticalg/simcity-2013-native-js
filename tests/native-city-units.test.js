import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeCityUnits} from '../src/native-city-units.js';
import {City} from '../src/simulation.js';
import {replayCityCommand} from '../src/offline-city.js';
import {advanceDensity,DENSITY_WAIT,densityOf} from '../src/density-development.js';
const json=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url))),secondary=json('assets/rules/secondary-units.json'),resources=json('assets/rules/resource-init.json');
test('all catalogue unit inventories survive JSON reload independently of initialization defaults',()=>{
 const lots=json('assets/catalog.json').map((asset,id)=>({id,asset:asset.id})),store=new NativeCityUnits(secondary,resources);
 for(const lot of lots){const tree=store.ensure(lot);assert.equal(store.ensure(lot),tree);assert.equal(tree.root.localFlags,undefined,'Missing native flag producers must remain explicit');tree.root.local.set(0xc86636f4,1,1);tree.root.localFlags=0x8000000000000022n;}
 const saved=JSON.parse(JSON.stringify(store.snapshot())),restored=new NativeCityUnits(secondary,resources).restore(saved,lots);
 assert.deepEqual(restored.snapshot(),saved);assert.equal(restored.lots.size,126);
 assert.equal(restored.lots.get(0).root.localFlags,0x8000000000000022n);
 restored.lots.get(0).root.local.get(0xc86636f4).amount=0;assert.equal(store.lots.get(0).root.local.get(0xc86636f4).amount,1);
});
test('corrupt or stale inventory ownership cannot partially replace current native city state',()=>{
 const lot={id:1,asset:'b5923139-a8a8d19e'},store=new NativeCityUnits(secondary,resources);store.ensure(lot).root.local.set(0xc86636f4,1,1);const before=store.snapshot();
 for(const mutate of [s=>s.lots.push(s.lots[0]),s=>s.lots[0].nodes[0].asset='missing',s=>s.lots[0].nodes[0].bins.push(s.lots[0].nodes[0].bins[0]),s=>s.lots[0].nodes[0].bins[0][1]=-1,s=>s.templates=[],s=>s.lots[0].nodes[0].removed=[123],s=>delete s.lots[0].nodes,s=>s.lots[0].nodes[0].flags='invalid']){
  const invalid=structuredClone(before);mutate(invalid);assert.throws(()=>store.restore(invalid,[lot]));assert.deepEqual(store.snapshot(),before);
 }
 assert.throws(()=>store.ensure({...lot,asset:'2c59d37e-e5bc6ecd'}),/lifecycle cleanup/);assert.deepEqual(store.snapshot(),before);
});

test('compact baselines preserve changed and removed bins, accept full legacy snapshots and bound offline save size',()=>{
 const lot={id:0,asset:'2c59d37e-e5bc6ecd'},store=new NativeCityUnits(secondary,resources),tree=store.ensure(lot),first=tree.root.local.bins.keys().next().value;
 tree.root.local.bins.delete(first);tree.root.local.set(0xc86636f4,1,1);
 const saved=JSON.parse(JSON.stringify(store.snapshot())),restored=new NativeCityUnits(secondary,resources).restore(saved,[lot]);assert.deepEqual(restored.snapshot(),saved);assert.equal(restored.lots.get(0).root.local.get(first),undefined);
 const legacy={format:1,lots:[{lot:0,asset:lot.asset,nodes:tree.nodes.map(node=>({id:node.id,asset:node.asset,bins:[...node.local.bins].map(([resource,bin])=>[resource,bin.amount,bin.capacity])}))}]};
 assert.deepEqual(new NativeCityUnits(secondary,resources).restore(legacy,[lot]).snapshot(),saved);
 const maximum=new NativeCityUnits(secondary,resources),types=json('assets/catalog.json').filter(a=>['r','c','i'].includes(a.category)),lots=Array.from({length:5000},(_,id)=>({id,asset:types[id%types.length].id}));maximum.reconcile(lots);
 const text=JSON.stringify(maximum.snapshot());assert.ok(Buffer.byteLength(text)<2_000_000,'Native inventories must leave room for the city and pending work in browser storage');
 assert.equal(new NativeCityUnits(secondary,resources).restore(JSON.parse(text),lots).lots.size,5000);
});

const catalog=json('assets/catalog.json'),economy=json('assets/rules/economy.json'),definitions={secondary,resources};
function cityWithUnits(beforeNativeUnitRetire){return new City(catalog,economy,{nativeUnitDefinitions:definitions,beforeNativeUnitRetire,roadTypes:json('assets/roads/catalog.json'),trafficRules:json('assets/roads/traffic-runtime.json'),roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-800,y:0},b:{x:800,y:0}}]});}

test('real City placement, save/restore and offline command replay preserve current native inventories',()=>{
 const city=cityWithUnits();city.developmentPolicy=1;assert.equal(city.plop({x:0,y:45},'r').ok,true);
 const lot=city.lots[0],tree=city.nativeUnits.lots.get(lot.id),worker=tree.root.local.get(0xc34ce87f);assert.ok(worker);worker.amount=1; // controlled changed inventory, not a birth/scheduling claim
 const saved=city.serialize(),restored=cityWithUnits();restored.restore(saved);assert.equal(restored.serialize(),saved);
 for(const command of [{type:'tax',value:11},{type:'ticks',value:12},{type:'speed',value:0}]){replayCityCommand(city,command);replayCityCommand(restored,command);}
 assert.equal(restored.serialize(),city.serialize());assert.equal(restored.nativeUnits.lots.get(lot.id).root.local.get(0xc34ce87f).amount,1);
 const incomplete=JSON.parse(restored.serialize());delete incomplete.nativeUnits.lots[0].nodes;
 const before=restored.serialize();assert.throws(()=>restored.restore(incomplete),/topology/);assert.equal(restored.serialize(),before);
 const withoutDefinitions=new City(catalog,economy);assert.throws(()=>withoutDefinitions.restore(before),/definitions.*preserve/);
});

test('density replacement and demolition retire the previous owned tree while preserving unaffected lots',()=>{
 const retired=[],city=cityWithUnits(row=>retired.push(row));city.developmentPolicy=1;
 for(const x of [0,24,48,72])assert.equal(city.plop({x,y:45},'r').ok,true);
 const lot=city.lots[0],old=city.nativeUnits.lots.get(lot.id),other=city.nativeUnits.lots.get(city.lots.at(-1).id);
 lot.grown=true;lot.occupancy=1;lot.growthProgress=DENSITY_WAIT[densityOf(city.asset(lot))];
 const removed=advanceDensity(city,lot,{road:city.roads[0],point:{x:lot.x,y:0},distance:Math.abs(lot.y)},true);assert.equal(removed.length,1);
 city.recompute();assert.equal(retired.length,2);assert.ok(retired.some(row=>row.tree===old&&row.replacement?.asset===lot.asset));assert.notEqual(city.nativeUnits.lots.get(lot.id),old);assert.ok([...city.nativeUnits.lots.values()].includes(other));
 assert.equal(city.bulldoze({x:lot.x,y:lot.y}).ok,true);assert.equal(city.nativeUnits.lots.has(lot.id),false);assert.equal(retired.length,3);assert.equal(JSON.parse(city.serialize()).nativeUnits.lots.length,city.lots.length);
});

test('legacy city loading initializes declarations once without firing home completion or refilling saved workers',()=>{
 const legacy=new City(catalog,economy);legacy.roads=[{id:0,gateway:true,a:{x:-800,y:0},b:{x:800,y:0}}];assert.equal(legacy.plop({x:0,y:45},'r').ok,true);legacy.lots[0].grown=true;
 const city=cityWithUnits();city.restore(legacy.serialize());const lot=city.lots[0],worker=city.nativeUnits.lots.get(lot.id).root.local.get(0xc34ce87f);assert.equal(worker.amount,0);
 worker.amount=1;const restored=cityWithUnits();restored.restore(city.serialize());assert.equal(restored.nativeUnits.lots.get(lot.id).root.local.get(0xc34ce87f).amount,1);
});
