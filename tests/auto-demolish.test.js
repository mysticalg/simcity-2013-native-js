import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {City}from '../src/simulation.js';
import {createRegionServer}from '../server/app.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),rules=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=()=>{const c=new City(catalog,rules,{roadTypes,trafficRules,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:-400,y:0}}]});assert.ok(c.road({x:-400,y:0},{x:400,y:0}).ok);return c};
test('auto-demolish is opt-in, previews without writes and replaces an occupied lot at full construction cost',()=>{
 const c=make();assert.ok(c.plop({x:0,y:48},'water').ok);const old=c.lots[0],cash=c.cash,before=c.serialize(),target=c.parcel({x:0,y:48},'water');
 assert.equal(c.plop({x:0,y:48},'water').ok,false);assert.equal(c.serialize(),before);
 const plan=c.placementPlan(target,true);assert.ok(plan.ok);assert.deepEqual(plan.clearedLots,[old]);assert.equal(plan.clearedRoads.length,0);assert.equal(c.serialize(),before);
 assert.ok(c.plop({x:0,y:48},'water',0,undefined,true).ok);assert.equal(c.lots.length,1);assert.notEqual(c.lots[0].id,old.id);assert.equal(c.cash,cash-plan.cost);
});
test('failed money, water and boundary checks cannot clear existing property',()=>{
 const c=make();c.plop({x:0,y:48},'water');c.cash=0;let before=c.serialize();assert.equal(c.plop({x:0,y:48},'water',0,undefined,true).ok,false);assert.equal(c.serialize(),before);
 c.cash=50000;c.terrain={dryFootprint:()=>false};before=c.serialize();assert.equal(c.plop({x:0,y:48},'water',0,undefined,true).ok,false);assert.equal(c.serialize(),before);
 c.terrain=null;before=c.serialize();assert.equal(c.plop({x:1024,y:48},'water',0,undefined,true).ok,false);assert.equal(c.serialize(),before);
});
test('new roads clear only intersecting lots, retain joined roads, and use the same preview and commit',()=>{
 const c=make();c.plop({x:0,y:48},'water');c.plop({x:160,y:48},'water');const old=c.lots[0],kept=c.lots[1],before=c.serialize(),a={x:0,y:0},b={x:0,y:128};
 assert.equal(c.road(a,b).ok,false);const plan=c.roadPlan(a,b,undefined,true);assert.ok(plan.ok);assert.deepEqual(plan.clearedLots,[old]);assert.equal(c.serialize(),before);
 assert.ok(c.road(a,b,undefined,true).ok);assert.deepEqual(c.lots,[kept]);assert.equal(c.roads.length,3);assert.ok(c.connectedRoads().has(c.roads.at(-1).id));
});
test('buildings can remove an overlapping player segment but must keep a remaining adjacent road and protect the entrance',()=>{
 const c=make();c.road({x:0,y:0},{x:0,y:128});const branch=c.roads.at(-1),lot=c.parcel({x:0,y:48},'water'),plan=c.placementPlan(lot,true);
 assert.ok(plan.ok);assert.deepEqual(plan.clearedRoads,[branch]);assert.ok(c.plop({x:0,y:48},'water',0,undefined,true).ok);assert.equal(c.roads.length,2);assert.ok(c.lots[0].connected);
 const before=c.serialize();assert.equal(c.plop({x:-448,y:0},'water',0,undefined,true).ok,false);assert.equal(c.serialize(),before);
 const isolated=make();const sole=isolated.parcel({x:0,y:0},'water');assert.equal(isolated.placementPlan(sole,true).ok,false,'cannot remove the only adjacent road');
});
test('rotated footprints do not demolish property only inside their AABB or beyond road ends',()=>{
 const c=make(),old={id:99,asset:catalog.find(a=>a.category==='water').id,x:0,y:90,w:32,h:32,angle:0};
 const far={a:{x:80,y:80},b:{x:160,y:80}};assert.equal(c.roadOverlapsLot(far,old),false);
 const angle=Math.PI/4,asset=catalog.find(a=>a.size[0]>=a.size[1]*1.5);assert.ok(asset);const size=asset.size;
 const lot={asset:asset.id,x:0,y:0,angle,w:(size[0]+size[1])/Math.sqrt(2),h:(size[0]+size[1])/Math.sqrt(2)};
 const road={a:{x:-lot.w/2,y:lot.h/2},b:{x:-lot.w/2+2,y:lot.h/2}};assert.equal(c.roadOverlapsLot(road,lot),false);
});
test('server save batches replay demolition atomically and duplicate saves cannot charge twice',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 try{
  const session=app.store.createSession(),c=new City(catalog,rules,{roadTypes,trafficRules,roads:[{id:0,gateway:true,sourceEntry:0x6f3f4505,a:{x:-1021.6874190979,y:166.42185394328828},b:{x:-902,y:166.56640625}}]});assert.ok(c.road({x:-884,y:166.6},{x:-500,y:166.6}).ok);assert.ok(c.plop({x:-650,y:120},'water').ok);app.store.claim('cape-trinity',1027,session.guest,c.serialize());
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const actions=[{type:'plop',point:{x:-650,y:120},category:'water',rotation:0,autoDemolish:true}],body={id:'auto_clear_save_batch',revision:0,type:'batch',actions};
  assert.equal((await(await request(body)).json()).ok,true);const saved=app.store.city('cape-trinity',1027);assert.equal(saved.revision,1);assert.equal(JSON.parse(saved.state).lots.length,1);assert.equal(JSON.parse(saved.state).cash,c.cash-3500);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  const response=await request({...body,id:'failed_auto_clear_batch',revision:1,actions:[...actions,{type:'invalid'}]});assert.equal(response.status,400);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  const malformed=await request({...body,id:'invalid_auto_clear_flag',revision:1,actions:[{...actions[0],autoDemolish:'true'}]});assert.equal(malformed.status,400);assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close()}
});
