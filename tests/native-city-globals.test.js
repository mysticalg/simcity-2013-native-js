import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NativeCityGlobals} from '../src/native-city-globals.js';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
import {City} from '../src/simulation.js';
import {runUnitRule} from '../src/unit-rules.js';
import {replayCityCommand} from '../src/offline-city.js';
import {createRegionServer} from '../server/app.js';
import {encodeSnapshot} from '../server/snapshots.js';
import {mergeSnapshot} from '../src/snapshots.js';
const bytes=p=>readFileSync(new URL('../'+p,import.meta.url)),json=p=>JSON.parse(bytes(p));
const selected=json('assets/rules/city-global-resources.json'),declarations=json('assets/rules/global-bins.json'),definitions={selected,declarations};
const site=selected.sites.find(site=>site.key==='CapeTrinity:1027'),bootstrap={key:site.key,snapshot:json('assets/'+site.file)};
const nativeUnitDefinitions={secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')};
const nativeMapDefinitions=json('assets/rules/residential-maps.json'),nativeMapOwner=await loadNativeCityMaps(nativeMapDefinitions,bootstrap.key,async file=>{const data=bytes('assets/'+file);return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);});
const nativeMapBootstrap={key:bootstrap.key,fields:nativeMapOwner.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:nativeMapOwner.baselines.get(field.resource)}))};
const make=(extra={})=>new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{nativeUnitDefinitions,nativeGlobalDefinitions:definitions,nativeGlobalBootstrap:bootstrap,nativeMapDefinitions,nativeMapBootstrap,roadTypes:json('assets/roads/catalog.json'),trafficRules:json('assets/roads/traffic-runtime.json'),...extra});

test('owned original global control words survive saves and legacy snapshots retain absent coverage',()=>{
 const store=new NativeCityGlobals(definitions,bootstrap);assert.deepEqual(store.controlWords,bootstrap.snapshot.controlWords);
 store.controlWords[1]=0x80000000;const saved=store.snapshot();
 const restored=new NativeCityGlobals(definitions,bootstrap).restore(saved);assert.deepEqual(restored.controlWords,[0,0x80000000]);
 const before=restored.snapshot(),bad=structuredClone(saved);bad.controlWords[0]=-1;
 assert.throws(()=>restored.restore(bad),/control word/);assert.deepEqual(restored.snapshot(),before);
 delete saved.controlWords;restored.restore(saved);assert.equal(restored.controlWords,undefined);assert.equal(Object.hasOwn(restored.snapshot(),'controlWords'),false);
});

test('selected global closure retains source hashes and actual bootstrap coverage for all ten original sites',()=>{
 assert.equal(selected.resources.length,200);assert.ok(!selected.resources.includes(0x37964372),'Native citizen ownership must not create a second browser budget balance');
 for(const [path,sha]of Object.entries(selected.sources))assert.equal(createHash('sha256').update(bytes('assets/'+path)).digest('hex'),sha,path);
 for(const site of selected.sites){
  assert.equal(createHash('sha256').update(bytes('assets/'+site.file)).digest('hex'),site.sha256);
  const store=new NativeCityGlobals(definitions,{key:site.key,snapshot:json('assets/'+site.file)}),saved=store.snapshot();
  assert.equal(saved.bins.length,200);assert.deepEqual(new NativeCityGlobals(definitions,{key:site.key,snapshot:json('assets/'+site.file)}).restore(JSON.parse(JSON.stringify(saved))).snapshot(),saved);
 }
});

test('global amounts are independent, validated atomically and never filled from bootstrap on restore',()=>{
 const store=new NativeCityGlobals(definitions,bootstrap),other=new NativeCityGlobals(definitions,bootstrap),resource=0xb1731656;
 assert.equal(store.bins.get(resource).amount,0);store.bins.get(resource).amount=7;assert.equal(other.bins.get(resource).amount,0);
 const saved=store.snapshot();other.restore(saved);assert.equal(other.bins.get(resource).amount,7);
 for(const change of [s=>s.bins.pop(),s=>s.bins.push(s.bins[0]),s=>s.bins[0][2]++,s=>s.bins[0][1]=-1,s=>s.origin.site='CapeTrinity:1026',s=>s.origin.sha256='0'.repeat(64)]){
  const bad=structuredClone(saved),before=other.snapshot();change(bad);assert.throws(()=>other.restore(bad));assert.deepEqual(other.snapshot(),before);
 }
 // Explicit previous coverage remains partial if a later catalogue expands.
 const partial=structuredClone(saved);partial.resources.pop();partial.bins.pop();const restored=new NativeCityGlobals(definitions,bootstrap).restore(partial);
 assert.deepEqual(restored.snapshot(),partial);assert.equal(restored.bins.get(saved.resources.at(-1)),undefined);
});

test('real City native rule changes survive JSON, compact snapshots and offline commands without legacy backfill',()=>{
 const city=make();assert.ok(city.plop({x:48,y:-500},'r',0,'2c59d37e-e5bc6ecd').ok);
 const lot=city.lots[0],tree=city.nativeUnits.lots.get(lot.id),creation=json('assets/rules/residential-create.json'),profile=creation.assets[lot.asset];
 const context={...profile,completeFloatProperties:true,completeKeyProperties:true,local:tree.root.local,global:city.nativeGlobals.bins,localFlags:0n,boundTransaction:null};
 const changed=runUnitRule(creation.rules['2c20f863'],context);assert.equal(changed.ok,true);assert.ok(changed.changes.some(change=>change.scope==='global'&&change.after>change.before));
 const saved=city.serialize(),restored=make();restored.restore(saved);assert.equal(restored.serialize(),saved);
 for(const action of [{type:'tax',value:11},{type:'ticks',value:2},{type:'speed',value:0}]){replayCityCommand(city,action);replayCityCommand(restored,action);}
 assert.equal(restored.serialize(),city.serialize());
 const full=encodeSnapshot(JSON.parse(saved)),compact=encodeSnapshot(JSON.parse(city.serialize()),full.layoutKey),merged=mergeSnapshot(compact,full);const client=make();client.restore(merged.state);assert.equal(client.serialize(),city.serialize());
 const before=city.serialize(),wrong=JSON.parse(before);wrong.nativeGlobals.origin.site='CapeTrinity:1026';assert.throws(()=>city.restore(wrong));assert.equal(city.serialize(),before);
 const unsupported=make({nativeGlobalDefinitions:undefined,nativeGlobalBootstrap:undefined});assert.throws(()=>unsupported.restore(saved),/native global definitions/);
 const legacy=JSON.parse(saved);delete legacy.nativeGlobals;delete legacy.nativeMaps;delete legacy.nativeUnits.unitPool;restored.restore(legacy);assert.equal(restored.nativeGlobals,null);assert.equal(restored.nativeMaps,null);assert.equal(restored.nativeUnits.pool,null);assert.equal(JSON.parse(restored.serialize()).nativeGlobals,undefined);
});

test('City-owned native map deltas survive offline replay and invalid restoration retains the whole city',()=>{
 const city=make(),resource=nativeMapDefinitions.resources[0],field=city.nativeMaps.fields.get(resource);
 field.values[12]++;field.total++;field.revision++;
 const saved=city.serialize(),restored=make();restored.restore(saved);assert.equal(restored.serialize(),saved);
 for(const action of [{type:'tax',value:11},{type:'ticks',value:2}]){replayCityCommand(city,action);replayCityCommand(restored,action);}
 assert.equal(restored.serialize(),city.serialize());assert.equal(restored.nativeMaps.fields.get(resource).values[12],field.values[12]);
 const before=city.serialize(),bad=JSON.parse(before);bad.nativeMaps.fields[0].total='-1';assert.throws(()=>city.restore(bad));assert.equal(city.serialize(),before);
 const unsupported=make({nativeMapDefinitions:undefined,nativeMapBootstrap:undefined});assert.throws(()=>unsupported.restore(saved),/native map definitions/);
});

test('fresh server cities own their exact native globals and replay preserves changed counters once',async()=>{
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession(),base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027';
  const request=(path,body)=>fetch(url+path,{method:body?'POST':'GET',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}).then(r=>r.json());
  assert.equal((await request('/claim',{})).ok,true);const fresh=await request('');assert.equal(fresh.state.nativeGlobals.origin.site,bootstrap.key);assert.equal(fresh.state.nativeGlobals.bins.length,200);
  const nativeRegionalDefinitions=json('assets/rules/regional-population.json'),sourceSite=nativeRegionalDefinitions.sites.find(row=>row.key===bootstrap.key);
  assert.deepEqual(fresh.state.nativeUnits.unitPool,sourceSite.unitPool);assert.equal(fresh.state.nativeHidden.records.length,sourceSite.markers.length);
  // Controlled changed inventory tests actual server reconstruction, rather
  // than asking the public command endpoint to accept arbitrary bin writes.
  const counter=0xb1731656;app.store.edit('cape-trinity',1027,session.guest,fresh.revision,'native_global_fixture',state=>{const city=make({nativeRegionalDefinitions,clock:json('assets/rules/clock.json')});city.restore(state);city.nativeGlobals.bins.get(counter).amount=7;return {state:city.serialize(),result:{ok:true}};});
  const body={id:'native_global_replay',revision:fresh.revision+1,type:'batch',actions:[{type:'tax',value:10},{type:'ticks',value:2}]},first=await request('/commands',body);assert.equal(first.ok,true);
  const retry=await request('/commands',body);assert.equal(retry.revision,first.revision);const saved=await request('');assert.equal(saved.state.nativeGlobals.bins.find(row=>row[0]===counter)[1],7);
 }finally{await app.close();}
});
