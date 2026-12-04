import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{projectUtilityMaintenance}from'../src/utility-maintenance.js';import{specializeResourceProperties}from'../src/resource-properties.js';import{City}from'../src/simulation.js';import{createRegionServer}from'../server/app.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),controls=json('rules/unit-controls.json'),economy=json('rules/economy.json'),source=json('rules/utility-maintenance-source.json'),catalog=json('catalog.json');
test('installed global-key selector census has 228 fits and 96 uniquely global slots',()=>{
 assert.equal(source.keySelector.operations,228);assert.equal(source.keySelector.uniqueGlobalSlots,96);assert.ok(source.keySelector.rows.every(row=>row[3].includes('global')));
 const rule=controls.maintenance.rules.aab0d089,definition=controls.maintenance.units['bbf240b9-bbf240b9'],program=specializeResourceProperties(rule,definition.floatProperties,{complete:true,keyProperties:definition.keyProperties,completeKeys:true});
 assert.equal(program.scopes.global[1].resource,0x60f5c80c);assert.equal(rule.scopes.global[1].resource,0xfbf3e9d3);
 const missing=controls.maintenance.rules['538d9cd6'];const retained=specializeResourceProperties(missing,definition.floatProperties,{complete:true,keyProperties:definition.keyProperties,completeKeys:true});assert.equal(retained.scopes.global[0].resource,0x2ca33bdb,'Missing optional category preserves the real original resource');
 assert.throws(()=>specializeResourceProperties(missing,definition.floatProperties,{complete:true,keyProperties:{}}),/Incomplete native key/);
});
test('complete original maintenance continuations produce open 40/40/100 and closed zero without erasing the 5000 default bin',()=>{
 for(const[id,amount]of[['b5923139-a8a8d19e',40],['d552c1f3-5dc95780',40],['bbf240b9-bbf240b9',100]]){
  const open=projectUtilityMaintenance(controls,economy,id,true),closed=projectUtilityMaintenance(controls,economy,id,false);assert.equal(open.amount,amount);assert.equal(closed.amount,0);assert.equal(open.globals.find(b=>b.resource===0x2ca33bdb).amount,5000+amount);assert.equal(closed.globals.find(b=>b.resource===0x2ca33bdb).amount,5000);assert.ok(closed.trace.some(t=>t.id==='aab0d089'&&t.ok));assert.ok(closed.trace.some(t=>t.id==='30bdd166'&&!t.ok));assert.ok(open.trace.some(t=>t.id==='30bdd166'&&t.ok));assert.equal(open.events.length,1);assert.equal(open.events[0].event.type,0x84);assert.equal(projectUtilityMaintenance(controls,economy,id,false),closed,'Repeated ticks reuse an immutable computed projection');
 }
});
test('live native-policy city stops wind/base and water maintenance after switch, while legacy replay retains its original totals',()=>{
 const city=new City(catalog,economy,{unitControls:controls,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});city.maintenancePolicy=1;assert.ok(city.plop({x:-200,y:64},'power').ok);assert.ok(city.plop({x:0,y:48},'water').ok);assert.equal(city.stats.expenses,180);const cash=city.cash;
 for(const lot of city.lots)assert.ok(city.toggleUnit(lot.id).ok);assert.equal(city.stats.expenses,0);assert.equal(city.stats.power,0);assert.equal(city.stats.water,0);assert.equal(city.cash,cash);city.minute=539;city.tick();assert.equal(city.cash,cash,'Closed utilities consume no next-hour maintenance');
 const state=city.serialize(),restored=new City(catalog,economy,{unitControls:controls});restored.restore(state);assert.equal(restored.maintenancePolicy,1);assert.equal(restored.stats.expenses,0);restored.maintenancePolicy=0;restored.recompute();assert.equal(restored.stats.expenses,180);restored.maintenancePolicy=1;for(const lot of restored.lots)assert.ok(restored.toggleUnit(lot.id).ok);assert.equal(restored.stats.expenses,180);
});

test('versioned server replay preserves old-client costs and saves native closed maintenance once',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));try{
  const session=app.store.createSession(),base='http://127.0.0.1:'+app.server.address().port;
  const request=async(region,action,body)=>await(await fetch(base+'/api/regions/'+region+'/cities/1027/'+action,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
  for(const[region,maintenance]of[['cape-trinity-2',undefined],['cape-trinity-3',1]]){
   assert.ok((await request(region,'claim',{})).ok);const policy=maintenance===undefined?{}:{maintenance};
   const build={type:'batch',development:1,...policy,revision:0,id:'maintenance_build',actions:[{type:'road',a:{x:-884,y:166.6},b:{x:-350,y:166.6}},{type:'plop',category:'power',point:{x:-760,y:248},rotation:0,alignRoad:true},{type:'plop',category:'water',point:{x:-600,y:120},rotation:0,alignRoad:true}]};
   assert.ok((await request(region,'commands',build)).ok);const before=JSON.parse(app.store.city(region,1027).state),body={type:'batch',...policy,revision:1,id:'maintenance_closed_hour',actions:[...before.lots.map(l=>({type:'toggle',lotId:l.id})),{type:'ticks',value:60}]};
   const result=await request(region,'commands',body);assert.ok(result.ok,JSON.stringify(result));const saved=app.store.city(region,1027).state,state=JSON.parse(saved);assert.equal(state.maintenancePolicy,maintenance??0);assert.equal(state.cash,before.cash-(maintenance===1?0:180));assert.equal((await request(region,'commands',body)).revision,result.revision);assert.equal(app.store.city(region,1027).state,saved);
  }
 }finally{await app.close()}
});

test('invalid maintenance metadata cannot partially toggle, demolish, charge or restore a city',()=>{
 const bad=structuredClone(controls);bad.maintenance.units['bbf240b9-bbf240b9'].keyProperties['0ad65f07'][2]=1;
 const city=new City(catalog,economy,{unitControls:bad,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});assert.ok(city.plop({x:0,y:48},'water').ok);city.maintenancePolicy=1;const before=city.serialize();assert.throws(()=>city.toggleUnit(city.lots[0].id),/Unsupported native resource key/);assert.equal(city.serialize(),before);assert.throws(()=>city.plop({x:0,y:48},'water',0,undefined,true),/Unsupported native resource key/);assert.equal(city.serialize(),before);
 const restored=new City(catalog,economy,{unitControls:bad}),empty=restored.serialize();assert.throws(()=>restored.restore(before),/Unsupported native resource key/);assert.equal(restored.serialize(),empty);
});
