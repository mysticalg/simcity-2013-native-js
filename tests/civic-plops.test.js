import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {City} from '../src/simulation.js';
import {createRegionServer} from '../server/app.js';
import {encodeSnapshot} from '../server/snapshots.js';
import {mergeSnapshot} from '../src/snapshots.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const catalog=json('catalog.json'),economy=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const civic=catalog.filter(a=>a.category==='civic'),provenance=json('plops/provenance.json'),definitions=json('rules/resource-init.json');
const nativeUnitDefinitions={secondary:json('rules/secondary-units.json'),resources:definitions};
const make=()=>new City(catalog,economy,{roadTypes,trafficRules,nativeUnitDefinitions});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('adding waste services preserves existing implicit civic selection for queued legacy commands',()=>{assert.equal(make().assets('civic')[0].unitId,'e02667a4');});

test('twenty-six original civic/park choices retain menu references, source prices and recoverable model/texture receipts',()=>{
 assert.equal(civic.length,26);
 assert.deepEqual(Object.fromEntries(['Government','Health','Fire','Police','Education','Sewage','Waste Disposal','Mass Transit','Parks'].map(g=>[g,civic.filter(a=>a.buildGroup===g).length])),{Government:1,Health:2,Fire:2,Police:2,Education:4,Sewage:2,'Waste Disposal':2,'Mass Transit':3,Parks:8});
 for(const asset of civic)assert.equal(asset.buildGroup,provenance.categoryClassification.menus[asset.nativeMenu]);
 assert.equal(catalog.filter(a=>a.category==='module').length,16);
 assert.equal(provenance.unitReferenceProperty,'0975695f');
 assert.deepEqual(provenance.selectable,catalog.filter(a=>a.addedBy==='civic-plops'&&a.category!=='module').map(a=>a.id));
 for(const asset of catalog.filter(a=>a.addedBy==='civic-plops')){
  assert.equal(asset.lazy,true);
  for(const [key,value]of Object.entries(asset.props))assert.equal(definitions.assets[asset.id].floatProperties[key],value);
  const meshes=json(asset.model);assert.ok(meshes.length>0);
  for(const mesh of meshes){assert.ok(mesh.position.length>0);assert.ok(mesh.indices.length>0);assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.position.length/3));}
 }
 for(const record of provenance.receipts){
  assert.match(record.source.sha256,/^[a-f0-9]{64}$/);
  if(record.file)assert.equal(hash(readFileSync('assets/'+record.file)),record.convertedSha256??record.source.sha256);
 }
 assert.deepEqual(readFileSync('assets/ui/civic.png'),readFileSync('assets/ui/plops/2d8850b8.png'));
});

test('manual sewage and waste construction replays once with original assembly prices and durable asset identities',async()=>{
 const city=make();city.cash=1000000;city.roads=[{id:0,a:{x:0,y:-1024},b:{x:0,y:1024},gateway:true}];const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();assert.equal(app.store.claim('cape-trinity',1027,session.guest,city.serialize()).ok,true);
  const expected=[['4510d0e3',3500,0],['dca517f2',64000,1],['5244a0a5',9000,2],['a16fc27f',111000,3]],actions=expected.map(([unit,cost,children],i)=>{const asset=civic.find(a=>a.unitId===unit);assert.equal(asset.buildCost,cost);assert.equal(asset.attachments.length,children);return {type:'plop',point:{x:asset.size[0]/2+16,y:-800+i*400},category:'civic',rotation:0,asset:asset.id};});
  const base='http://127.0.0.1:'+app.server.address().port,endpoint=base+'/api/regions/cape-trinity/cities/1027/commands',body={id:'original_waste_inventory',revision:0,type:'batch',actions},request=()=>fetch(endpoint,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await(await request()).json();assert.equal(result.ok,true,JSON.stringify(result));const saved=app.store.city('cape-trinity',1027).state,state=JSON.parse(saved),restored=make();restored.restore(state);
  assert.deepEqual(restored.lots.map(l=>l.asset),actions.map(a=>a.asset));assert.equal(restored.cash,812500);assert.equal(restored.stats.expenses,1500);assert.equal((await(await request()).json()).revision,result.revision);assert.equal(app.store.city('cape-trinity',1027).state,saved);
 }finally{await app.close();}
});

test('each selected building plops its own original identity and footprint, with declared construction and upkeep',()=>{
 for(const asset of civic){
  const city=make();city.cash=1000000;const cash=city.cash;
  const result=city.plop({x:asset.size[0]/2+24,y:-600},'civic',0,asset.id);
  assert.equal(result.ok,true,asset.name+': '+result.message);
  const lot=city.lots[0];assert.equal(lot.asset,asset.id);assert.equal(lot.grown,true);assert.equal(lot.occupancy,1);
  assert.equal(cash-city.cash,asset.buildCost);assert.equal(city.stats.expenses,asset.upkeep);
  assert.equal(lot.connected,true);assert.deepEqual([lot.w,lot.h],asset.size);
  assert.match(result.message,/built/);
 }
});

test('authored school/bus-depot attachments contribute their recovered prices and maintenance',()=>{
 const school=civic.find(a=>a.unitId==='c264a268'),depot=civic.find(a=>a.unitId==='0403377d');
 assert.deepEqual(school.attachments,['8c4245a6-346556a6']);assert.equal(school.buildCost,16000);assert.equal(school.upkeep,400);
 assert.deepEqual(depot.attachments,['06dca4b9-06dca4b9']);assert.equal(depot.buildCost,20000);assert.equal(depot.upkeep,300);
 const town=civic.find(a=>a.unitId==='2d8850b8');assert.equal(town.buildCost,0);assert.equal(town.upkeep,200);
});

test('expanded service inventory retains original budgets and High School bus-lot assembly',()=>{
 const hospital=civic.find(a=>a.unitId==='e02667a4'),school=civic.find(a=>a.unitId==='64f750e2'),college=civic.find(a=>a.unitId==='a826fa3e'),university=civic.find(a=>a.unitId==='4250ae35');
 assert.deepEqual([hospital.buildCost,school.buildCost,college.buildCost,university.buildCost],[120000,60000,42000,88000]);
 assert.deepEqual([hospital.upkeep,school.upkeep,college.upkeep,university.upkeep],[1700,1100,500,1600]);
 assert.deepEqual(school.attachments,['67de8c40-ee84b0b0']);
 const city=make(),before=city.serialize();
 assert.equal(city.plop({x:hospital.size[0]/2+24,y:-600},'civic',0,hospital.id).ok,false);
 assert.equal(city.serialize(),before,'An unaffordable hospital cannot partially debit or create lots');
});

test('a catalog selection cannot plop a module or cross-category asset; civic identity survives compact snapshots',()=>{
 const city=make(),before=city.serialize();
 for(const asset of ['ffffffff-ffffffff','8c4245a6-346556a6',catalog.find(a=>a.category==='r').id]){
  assert.equal(city.plop({x:64,y:-600},'civic',0,asset).ok,false);assert.equal(city.serialize(),before);
 }
 const clinic=civic.find(a=>a.unitId==='30236d71');assert.equal(city.plop({x:64,y:-600},'civic',0,clinic.id).ok,true);
 const full=encodeSnapshot(JSON.parse(city.serialize())),delta=encodeSnapshot(JSON.parse(city.serialize()),full.layoutKey);
 const restored=make();restored.restore(mergeSnapshot(delta,full).state);
 assert.equal(restored.lots[0].asset,clinic.id);assert.equal(restored.lots[0].category,'civic');assert.equal(restored.cash,30000);
});

test('manual command batches replay new road joins and an exact civic selection once, rejecting malformed asset identities',async()=>{
 const city=make();city.roads=[{id:0,a:{x:-1021.6874190979,y:166.42185394328828},b:{x:-902,y:166.56640625},gateway:true,sourceEntry:0x6f3f4505}];
 city.nextId=1;city.recompute();
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();assert.equal(app.store.claim('cape-trinity',1027,session.guest,city.serialize()).ok,true);
  const base='http://127.0.0.1:'+app.server.address().port,endpoint=base+'/api/regions/cape-trinity/cities/1027/commands';
  const actions=[{type:'road',a:{x:-884,y:166.6},b:{x:-500,y:166.6},sourceEntry:0x13e5fc33},
   {type:'plop',point:{x:-650,y:264},category:'civic',rotation:0,asset:'2d8850b8-853e01ea'}];
  const request=body=>fetch(endpoint,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={id:'civic_join_native',revision:0,type:'batch',actions};
  assert.equal((await(await request(body)).json()).ok,true);assert.equal((await(await request(body)).json()).revision,1);
  const saved=app.store.city('cape-trinity',1027),state=JSON.parse(saved.state),restored=make();restored.restore(state);
  assert.equal(saved.revision,1);assert.equal(state.lots.length,1);assert.equal(state.lots[0].asset,actions[1].asset);
  assert.equal(state.roads[1].a.x,-902);assert.ok(restored.connectedRoads().has(state.roads[1].id));
  const invalid=await request({id:'invalid_asset_type',revision:1,type:'plop',point:{x:64,y:-600},category:'civic',rotation:0,asset:123});
  assert.equal(invalid.status,400);assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close();}
});
