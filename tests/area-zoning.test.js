import {test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createRegionServer}from'../server/app.js';import{City}from'../src/simulation.js';import{areaZonePlan}from'../src/area-zoning.js';import{replayCityCommand}from'../src/offline-city.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),economy=json('rules/economy.json'),trafficRules=json('roads/traffic-runtime.json'),roadTypes=json('roads/catalog.json');
const make=()=>{const city=new City(catalog,economy,{trafficRules,roadTypes,roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-800,y:0},b:{x:800,y:0}}]});city.developmentPolicy=1;return city;};
test('diagonal road frontage is zoned on both sides without overlapping the road or other lots',()=>{
 const c=make();c.roads[0].a={x:-400,y:-400};c.roads[0].b={x:400,y:400};c.recompute();assert.ok(c.zoneArea({x:-200,y:-200},{x:200,y:200},'r').ok);assert.ok(c.lots.length>8);assert.ok(c.lots.some(l=>l.y>l.x));assert.ok(c.lots.some(l=>l.y<l.x));for(const lot of c.lots)assert.equal(c.canPlace(lot,{clearedLots:[lot]}),'');
});
test('dragging an area plans multiple clear frontage lots without writes and commits them free in one revision',()=>{
 const c=make(),a={x:-120,y:-100},b={x:120,y:100},before=c.serialize(),plan=areaZonePlan(c,a,b,'r');assert.ok(plan.ok);assert.ok(plan.lots.length>=16);assert.equal(c.serialize(),before);assert.deepEqual(areaZonePlan(c,b,a,'r'),plan);
 const cash=c.cash,revision=c.revision;assert.ok(c.zoneArea(a,b,'r').ok);assert.equal(c.lots.length,plan.lots.length);assert.equal(c.revision,revision+1);assert.equal(c.cash,cash);assert.ok(c.lots.every(l=>!l.grown&&l.x>=a.x&&l.x<=b.x&&l.y>=a.y&&l.y<=b.y));assert.equal(new Set(c.lots.map(l=>l.id)).size,c.lots.length);
 const full=c.serialize();assert.equal(c.zoneArea(a,b,'r').ok,false);assert.equal(c.serialize(),full);
});
test('area zoning preserves occupied property, roads, utilities and water and cannot bypass bounds or lot limits',()=>{
 const c=make();assert.ok(c.plop({x:-80,y:80},'power').ok);const power=c.lots[0],roads=JSON.stringify(c.roads);assert.ok(c.zoneArea({x:-220,y:20},{x:220,y:160},'c').ok);assert.equal(c.lots[0],power);assert.equal(JSON.stringify(c.roads),roads);
 const before=c.serialize();for(const [a,b,cat]of [[{x:0,y:0},{x:1050,y:20},'r'],[{x:0,y:0},{x:40,y:40},'power'],[{x:NaN,y:0},{x:40,y:40},'r']]){assert.equal(c.zoneArea(a,b,cat).ok,false);assert.equal(c.serialize(),before);}
 c.terrain={dryFootprint:()=>false};assert.equal(c.zoneArea({x:300,y:20},{x:500,y:100},'i').ok,false);delete c.terrain;
 c.lots=Array.from({length:5000},(_,i)=>({...power,id:i+1,x:-900,y:900}));const full=c.serialize();assert.equal(c.zoneArea({x:200,y:20},{x:400,y:100},'r').ok,false);assert.equal(c.serialize(),full);
});
test('compact area commands replay exactly through an offline reload, including partially occupied selections',()=>{
 const c=make(),restored=make();c.plop({x:0,y:50},'c');restored.restore(c.serialize());const command={type:'zone-area',a:{x:-120,y:10},b:{x:120,y:130},category:'r'};assert.ok(c.zoneArea(command.a,command.b,command.category).ok);replayCityCommand(restored,command);assert.equal(restored.serialize(),c.serialize());
});
test('area-zoned frontage grows automatically into original high-rise models when serviced on a high-density road',()=>{
 const c=make();for(const x of[-650,-500,-350])assert.ok(c.plop({x,y:80},'power').ok);for(const x of[-700,-600,-500,-400,-300,-200])assert.ok(c.plop({x,y:-48},'water').ok);
 assert.ok(c.zoneArea({x:-8,y:15},{x:80,y:120},'r').ok);assert.ok(c.zoneArea({x:220,y:15},{x:295,y:120},'c').ok);assert.ok(c.zoneArea({x:450,y:15},{x:580,y:120},'i').ok);
 c.tick(700);for(const cat of['r','c','i'])assert.ok(c.lots.some(l=>l.category===cat&&c.asset(l).density===3),cat+' did not reach high density');
 for(const cat of['r','c']){const lot=c.lots.find(l=>l.category===cat&&c.asset(l).density===3),meshes=json(c.asset(lot).model);let height=-Infinity;for(const mesh of meshes)for(let i=2;i<mesh.position.length;i+=3)height=Math.max(height,mesh.position[i]);assert.ok(height>100,cat+' is not an original tower');}
});

test('region server validates, replays and retries area commands once without persisting a failed batch',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));try{
 const session=app.store.createSession(),base='http://127.0.0.1:'+app.server.address().port,request=async(action,body)=>await(await fetch(base+'/api/regions/cape-trinity-6/cities/1027/'+action,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
 assert.ok((await request('claim',{})).ok);
 const body={type:'batch',development:1,maintenance:1,revision:0,id:'area_zoning_test',actions:[{type:'road',a:{x:-884,y:166.6},b:{x:-350,y:166.6}},{type:'zone-area',a:{x:-750,y:185},b:{x:-500,y:300},category:'r'}]};
 const result=await request('commands',body);assert.ok(result.ok,JSON.stringify(result));const saved=app.store.city('cape-trinity-6',1027).state;assert.ok(JSON.parse(saved).lots.length>4);assert.equal((await request('commands',body)).revision,result.revision);assert.equal(app.store.city('cape-trinity-6',1027).state,saved);
 const bad=await request('commands',{...body,revision:result.revision,id:'invalid_area_test',actions:[{type:'zone-area',a:{x:-500,y:185},b:{x:-300,y:300},category:'c'},{type:'zone-area',a:{x:0,y:0},b:{x:2000,y:2000},category:'r'}]});assert.ok(!bad.ok);assert.equal(app.store.city('cape-trinity-6',1027).state,saved);
 }finally{await app.close()}
});
