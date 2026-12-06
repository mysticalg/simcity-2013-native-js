import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';import {replayCityCommand} from '../src/offline-city.js';
import {createRegionServer} from '../server/app.js';import {HeightField} from '../src/terrain.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const catalog=json('catalog.json'),rules=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=(terrain)=>new City(catalog,rules,{terrain,roadTypes,trafficRules,roads:[{id:0,gateway:true,a:{x:-128,y:-400},b:{x:0,y:-400},sourceEntry:0x13e5fc33}]});
const command={type:'road-arc',a:{x:0,y:-400},handle:{x:128,y:-400},b:{x:128,y:-272},sourceEntry:0x13e5fc33};
test('one arc preview and commit retain unsnapped native samples, price once, connect and survive save/replay',()=>{
 const city=make(),before=city.serialize(),plan=city.roadArcPlan(command.a,command.handle,command.b,command.sourceEntry);
 assert.ok(plan.ok,plan.message);assert.equal(city.serialize(),before);
 assert.ok(plan.points.length>4);assert.ok(plan.points.slice(1,-1).some(p=>p.x%8!==0&&p.y%8!==0));
 const cash=city.cash;replayCityCommand(city,command);assert.equal(city.cash,cash-plan.cost);
 assert.equal(city.roads.length,plan.points.length);
 for(let i=1;i<city.roads.length;i++){assert.deepEqual(city.roads[i].a,plan.points[i-1]);assert.deepEqual(city.roads[i].b,plan.points[i]);assert.ok(city.connectedRoads().has(city.roads[i].id));}
 const restored=make();restored.restore(city.serialize());assert.equal(restored.serialize(),city.serialize());
 const replay=make();replayCityCommand(replay,command);assert.equal(replay.serialize(),city.serialize());
});
test('failed affordability, terrain, geometry and road-limit checks preserve the whole city',()=>{
 for(const alter of [c=>{c.cash=100;},c=>{c.terrain={height:()=>0,dryFootprint:x=>x<60};},c=>{c.roads.push(...Array.from({length:4995},(_,i)=>({id:i+1,a:{x:-900,y:-900},b:{x:-800,y:-900}})));}]){
  const city=make();alter(city);const before=city.serialize();assert.equal(city.roadArc(command.a,command.handle,command.b,command.sourceEntry).ok,false);assert.equal(city.serialize(),before);
 }
 const city=make(),before=city.serialize();assert.equal(city.roadArc(command.a,command.handle,{x:200,y:-400},command.sourceEntry).ok,false);assert.equal(city.serialize(),before);
});
test('server and offline replay agree on an atomic saved arc; retries charge once and malformed commands leave revision intact',async()=>{
 const manifest=json('regions/cape-trinity/region.json'),site=manifest.sites.find(s=>s.uid===1027),bytes=readFileSync('assets/regions/cape-trinity/'+site.terrain.file),terrain=new HeightField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),site.terrain,manifest);
 let city,arc;
 for(const x of [0,256,-256,512,-512])for(const y of [0,256,-256,512,-512]){
  if(city)continue;const candidate=make(terrain);candidate.roads=[{id:0,gateway:true,a:{x:x-128,y},b:{x,y},sourceEntry:0x13e5fc33}];
  const next={...command,a:{x,y},handle:{x:x+128,y},b:{x:x+128,y:y+128}};
  if(candidate.roadArcPlan(next.a,next.handle,next.b,next.sourceEntry).ok){city=candidate;arc=next;}
 }
 assert.ok(city,'Bundled original terrain must provide one dry arc fixture');
 const initial=city.serialize();replayCityCommand(city,arc);
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();app.store.claim('cape-trinity',1027,session.guest,initial);
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';
  const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={id:'native_arc_replay',revision:0,type:'batch',actions:[arc]};
  const result=await request(body);const reply=await result.json();assert.equal(result.status,200,JSON.stringify(reply));
  const saved=app.store.city('cape-trinity',1027);assert.deepEqual(JSON.parse(saved.state).roads,JSON.parse(city.serialize()).roads);assert.equal(JSON.parse(saved.state).cash,city.cash);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  assert.equal((await request({id:'bad_arc_anchor',revision:1,...arc,handle:{x:Infinity,y:0}})).status,400);
  assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close();}
});
