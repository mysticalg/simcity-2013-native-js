import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{City}from'../src/simulation.js';import{encodeSnapshot}from'../server/snapshots.js';import{mergeSnapshot}from'../src/snapshots.js';
import{createRegionServer}from'../server/app.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),economy=json('rules/economy.json'),controls=json('rules/unit-controls.json'),init=json('rules/resource-init.json');
const make=()=>{const city=new City(catalog,economy,{unitControls:controls});city.cash=1000000;city.maintenancePolicy=1;return city;};
const expected=[['9122c84d','power',33000,145,201],['94c243eb','power',17000,450,1250],['da87b792','power',145000,1300,3333.5],['6e296726','power',27500,856,2500],['244f51db','water',44000,400,500]];
test('five original utility choices retain distinct starter modules, declared production values and prices',()=>{
 assert.equal(catalog.filter(a=>a.category==='power').length,5);assert.equal(catalog.filter(a=>a.category==='water').length,2);
 for(const[id,category,cost,upkeep,nominal]of expected){
  const asset=catalog.find(a=>a.unitId===id),city=make();assert.equal(asset.category,category);assert.equal(asset.buildCost,cost);assert.equal(asset.upkeep,upkeep);assert.equal(asset.attachments.length,1);
  assert.equal(city.constructionUnits(asset).length,2);assert.ok(city.constructionUnits(asset).every(a=>a.category!=='turbine'),'Other plants must not acquire a wind turbine');
  for(const unit of city.constructionUnits(asset))for(const[key,value]of Object.entries(unit.props))assert.equal(init.assets[unit.id].floatProperties[key],value);
  const before=city.cash,result=city.plop({x:asset.size[0]/2+16,y:-600},category,0,asset.id);assert.equal(result.ok,true,asset.name+': '+result.message);assert.match(result.message,new RegExp(asset.name));assert.equal(before-city.cash,cost);assert.equal(city.stats.expenses,upkeep);assert.equal(city.stats[category],nominal);assert.equal(city.lots[0].asset,asset.id);
  assert.equal(city.canToggle(city.lots[0]),true);assert.equal(city.toggleUnit(city.lots[0].id).ok,true);assert.equal(city.stats[category],0);assert.equal(city.stats.expenses,0);
  const full=encodeSnapshot(JSON.parse(city.serialize())),delta=encodeSnapshot(JSON.parse(city.serialize()),full.layoutKey),restored=make();restored.restore(mergeSnapshot(delta,full).state);assert.equal(restored.lots[0].asset,asset.id);assert.equal(restored.unitIsOpen(restored.lots[0]),false);assert.equal(restored.stats[category],0);assert.equal(restored.toggleUnit(restored.lots[0].id).ok,true);assert.equal(restored.stats[category],nominal);
 }
});
test('the legacy wind plant retains its small turbine and water pumping counts only the actual producer bundle',()=>{
 const city=make(),wind=catalog.find(a=>a.unitId==='b5923139');assert.deepEqual(city.constructionUnits(wind).map(a=>a.unitId),['b5923139','d552c1f3']);assert.equal(city.plop({x:64,y:-600},'power').ok,true);assert.equal(city.stats.power,104);assert.equal(city.stats.expenses,80);
 const pumping=catalog.find(a=>a.unitId==='244f51db'),pump=catalog.find(a=>a.unitId==='ceaa14ae');assert.equal(pumping.waterProducer,false);assert.equal(pump.waterProducer,true);assert.equal(pumping.props['0cd9c693'],1000);assert.equal(pump.props['0cd9c693'],1000);
});
test('a shared manual save replays all selected utility identities and starter charges exactly once',async()=>{
 const city=make();city.roads=[{id:0,a:{x:0,y:-1024},b:{x:0,y:1024},gateway:true}];const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();assert.equal(app.store.claim('cape-trinity',1027,session.guest,city.serialize()).ok,true);
  const base='http://127.0.0.1:'+app.server.address().port,endpoint=base+'/api/regions/cape-trinity/cities/1027/commands';
  const actions=expected.map(([id,category],i)=>{const asset=catalog.find(a=>a.unitId===id);return {type:'plop',point:{x:asset.size[0]/2+16,y:-800+i*400},category,rotation:0,asset:asset.id};});
  const body={id:'original_utility_inventory',revision:0,type:'batch',actions},request=()=>fetch(endpoint,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const response=await request(),result=await response.json();assert.equal(result.ok,true,JSON.stringify(result));const saved=app.store.city('cape-trinity',1027).state,state=JSON.parse(saved);assert.deepEqual(state.lots.map(l=>l.asset),actions.map(a=>a.asset));assert.equal(state.cash,1000000-expected.reduce((sum,row)=>sum+row[2],0));assert.equal((await(await request()).json()).revision,result.revision);assert.equal(app.store.city('cape-trinity',1027).state,saved);
 }finally{await app.close();}
});
