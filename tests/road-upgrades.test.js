import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {City}from '../src/simulation.js';
import {laneTable,buildRoadNetwork}from '../src/road-network.js';
import {createRegionServer}from '../server/app.js';
import {roadSurfaces}from '../src/road-surfaces.js';
import {encodeSnapshot}from '../server/snapshots.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),economy=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=(entry=0x13e5fc33)=>new City(catalog,economy,{roadTypes,trafficRules,roads:[{id:0,gateway:true,sourceEntry:entry,a:{x:-128,y:-400},b:{x:0,y:-400}}]});

test('upgrade and downgrade relationships are the installed native path links, keeping street and avenue chains separate',()=>{
 const complete=json('roads/traffic.json');
 for(const [id,upgrade,downgrade]of [[0x13e5fc33,0x22a85851,0x0984f4ed],[0x22a85851,0xf8900236,0x13e5fc33],[0xf8900236,0,0x22a85851],[0xe5ce83a6,0x82e62ca6,0],[0x82e62ca6,0x6fb8287e,0xe5ce83a6],[0x6fb8287e,0,0x82e62ca6]]){
  const key=id.toString(16),path=trafficRules.paths[key];assert.equal(path.upgrade,upgrade);assert.equal(path.downgrade,downgrade);assert.deepEqual(path,complete.paths[key]);
 }
});
test('a street changes native type, lanes and cached graph while preserving identity, nearby lots and endpoints',()=>{
 const c=make();assert.equal(c.road({x:0,y:-400},{x:128,y:-400},0x13e5fc33).ok,true);
 assert.equal(c.plop({x:64,y:-340},'r').ok,true);
 const road=c.roads[1],geometry=structuredClone(road),lots=structuredClone(c.lots),nextId=c.nextId,cash=c.cash,network=c.roadNetwork,before=c.serialize();
 const plan=c.roadChangePlan(road.id);assert.equal(plan.ok,true);assert.equal(plan.cost,512);assert.equal(c.serialize(),before,'preview is read-only');
 assert.equal(c.changeRoad(road.id).ok,true);assert.equal(c.cash,cash-512);assert.equal(c.roads[1],road);assert.equal(road.sourceEntry,0x22a85851);
 assert.deepEqual(road.a,geometry.a);assert.deepEqual(road.b,geometry.b);assert.equal(c.nextId,nextId);assert.deepEqual(c.lots,lots);assert.notEqual(c.roadNetwork,network);
 assert.ok(c.connectedRoads().has(road.id));assert.equal(laneTable(trafficRules,road).lanesPerDirection,2);
 assert.equal(c.changeRoad(road.id).ok,true);assert.equal(road.sourceEntry,0xf8900236);
 const cashAtHigh=c.cash;assert.equal(c.changeRoad(road.id).ok,false);assert.equal(c.cash,cashAtHigh);
 assert.equal(c.changeRoad(road.id,'downgrade').ok,true);assert.equal(road.sourceEntry,0x22a85851);assert.equal(c.cash,cashAtHigh,'current downgrade policy gives no refund');
});
test('avenue upgrade to original streetcar type changes rail eligibility without changing its footprint',()=>{
 const c=make(0xe5ce83a6);assert.equal(c.road({x:0,y:-400},{x:128,y:-400},0xe5ce83a6).ok,true);const road=c.roads[1];
 assert.equal(c.changeRoad(road.id).ok,true);assert.equal(road.sourceEntry,0x82e62ca6);assert.equal(c.roadWidth(road),48);
 assert.equal(c.changeRoad(road.id).ok,true);assert.equal(road.sourceEntry,0x6fb8287e);assert.equal(c.roadWidth(road),48);
 assert.equal(buildRoadNetwork([road],trafficRules,0xa63ddc77).edges.length,1);
 assert.equal(c.changeRoad(road.id,'downgrade').ok,true);assert.equal(buildRoadNetwork([road],trafficRules,0xa63ddc77).edges.length,0);
});
test('gateway protection, unsupported dirt targets and insufficient money leave construction unchanged',()=>{
 const c=make();c.road({x:0,y:-400},{x:128,y:-400},0x13e5fc33);const id=c.roads[1].id;
 for(const [roadId,direction]of [[0,'upgrade'],[id,'downgrade'],[12345,'upgrade'],[id,'replace']]){const before=c.serialize();assert.equal(c.changeRoad(roadId,direction).ok,false);assert.equal(c.serialize(),before);}
 c.cash=511;const before=c.serialize();assert.equal(c.changeRoad(id).ok,false);assert.equal(c.serialize(),before);
 c.cash=512;assert.equal(c.changeRoad(id).ok,true);assert.equal(c.cash,0);c.cash=-1;assert.equal(c.changeRoad(id,'downgrade').ok,true);assert.equal(c.cash,-1,'free downgrade remains available with a negative treasury');
});
test('changed source entries survive saves and invalidate the compact layout key',()=>{
 const c=make();c.road({x:0,y:-400},{x:128,y:-400},0x13e5fc33);const before=encodeSnapshot(JSON.parse(c.serialize()));
 c.changeRoad(c.roads[1].id);const after=encodeSnapshot(JSON.parse(c.serialize()),before.layoutKey);assert.notEqual(after.layoutKey,before.layoutKey);assert.ok(after.state.roads);
 const restored=make();restored.restore(c.serialize());assert.deepEqual(restored.roads,c.roads);assert.equal(restored.cash,c.cash);
});
test('manual save batches replay road upgrades once and reject malformed changes without advancing revision',async()=>{
 const city=make();city.roads=[{id:0,gateway:true,sourceEntry:0x6f3f4505,a:{x:-1021.6874190979,y:166.42185394328828},b:{x:-902,y:166.56640625}}];city.nextId=1;city.recompute();
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();app.store.claim('cape-trinity',1027,session.guest,city.serialize());
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';
  const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const actions=[{type:'road',a:{x:-884,y:166.6},b:{x:-500,y:166.6},sourceEntry:0x13e5fc33},{type:'road-change',roadId:1,direction:'upgrade'},{type:'road-change',roadId:1,direction:'downgrade'},{type:'road-change',roadId:1,direction:'upgrade'}];
  const body={id:'native_road_upgrades',revision:0,type:'batch',actions};assert.equal((await(await request(body)).json()).ok,true);
  const first=app.store.city('cape-trinity',1027);assert.equal(JSON.parse(first.state).roads[1].sourceEntry,0x22a85851);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,first.state);
  const invalid=await request({id:'invalid_upgrade_id',revision:1,type:'road-change',roadId:'1',direction:'upgrade'});assert.equal(invalid.status,400);assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close()}
});

test('density changes rebuild a connected crossing surface without moving its original joins',()=>{
 const c=make();assert.ok(c.road({x:0,y:-400},{x:128,y:-400}).ok);assert.ok(c.road({x:64,y:-400},{x:64,y:-272}).ok);const road=c.roads[1],before=roadSurfaces(c.roads,roadTypes,()=>0,null,c.roadNetwork),coordinates=c.roads.map(r=>[r.id,r.a,r.b]);
 assert.ok(before.batches.has('junction-street'));assert.ok(c.changeRoad(road.id).ok);const after=roadSurfaces(c.roads,roadTypes,()=>0,null,c.roadNetwork);
 assert.ok(after.batches.has('junction-asphalt'));assert.notDeepEqual(after.batches.get('a855c9a1').uv,before.batches.get('a855c9a1').uv);assert.deepEqual(c.roads.map(r=>[r.id,r.a,r.b]),coordinates);assert.ok(c.roads.every(r=>c.connectedRoads().has(r.id)));
});
