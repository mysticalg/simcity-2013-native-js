import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';import {replayCityCommand} from '../src/offline-city.js';
import {createRegionServer} from '../server/app.js';import {HeightField} from '../src/terrain.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const catalog=json('catalog.json'),rules=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=(terrain)=>new City(catalog,rules,{terrain,roadTypes,trafficRules,roads:[{id:0,gateway:true,a:{x:-128,y:-400},b:{x:0,y:-400},sourceEntry:0x13e5fc33}]});
const command={type:'road-rectangle',a:{x:0,y:-400},b:{x:192,y:-272},sourceEntry:0x13e5fc33,square:false};

test('rectangle and constrained square commit one complete outline and preserve native candidate anchors through save/replay',()=>{
 for(const square of [false,true]){
  const city=make(),before=city.serialize(),plan=city.roadRectanglePlan(command.a,command.b,command.sourceEntry,false,square);
  assert.ok(plan.ok,plan.message);assert.equal(city.serialize(),before);assert.equal(plan.segments.length,4);
  const lengths=plan.segments.map(s=>Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y));
  assert.equal(new Set(lengths.map(n=>Math.round(n))).size,square?1:2);
  const cash=city.cash;replayCityCommand(city,{...command,square});assert.equal(city.cash,cash-plan.cost);assert.equal(city.roads.length,5);
  for(const road of city.roads)assert.ok(city.connectedRoads().has(road.id));
  const restored=make();restored.restore(city.serialize());assert.equal(restored.serialize(),city.serialize());
  const replay=make();replayCityCommand(replay,{...command,square});assert.equal(replay.serialize(),city.serialize());
 }
});
test('rectangle geometry, perimeter affordability, terrain and capacity failures leave every road, lot, id and treasury unchanged',()=>{
 for(const alter of [c=>{c.cash=100;},c=>{c.terrain={height:()=>0,dryFootprint:(x,y)=>x<100};},c=>{c.roads.push(...Array.from({length:4997},(_,i)=>({id:i+1,a:{x:-900,y:-900},b:{x:-800,y:-900}})));}]){
  const city=make();alter(city);const before=city.serialize();assert.equal(city.roadRectangle(command.a,command.b,command.sourceEntry).ok,false);assert.equal(city.serialize(),before);
 }
 const city=make(),before=city.serialize();for(const end of [{x:NaN,y:1},{x:2000,y:2},command.a]){assert.equal(city.roadRectangle(command.a,end,command.sourceEntry).ok,false);assert.equal(city.serialize(),before);}
});
test('server and offline replay agree on an atomic rectangle; retries charge once and malformed commands leave revision intact',async()=>{
 const manifest=json('regions/cape-trinity/region.json'),site=manifest.sites.find(s=>s.uid===1027),bytes=readFileSync('assets/regions/cape-trinity/'+site.terrain.file),terrain=new HeightField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),site.terrain,manifest);
 let city,rectangle;
 for(const x of [0,256,-256,512,-512])for(const y of [0,256,-256,512,-512]){
  if(city)continue;const candidate=make(terrain);candidate.roads=[{id:0,gateway:true,a:{x:x-128,y},b:{x,y},sourceEntry:0x13e5fc33}];
  const next={...command,a:{x,y},b:{x:x+192,y:y+128}};
  if(candidate.roadRectanglePlan(next.a,next.b,next.sourceEntry).ok){city=candidate;rectangle=next;}
 }
 assert.ok(city,'Bundled original terrain must provide one dry rectangle fixture');
 const initial=city.serialize();replayCityCommand(city,rectangle);
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();app.store.claim('cape-trinity',1027,session.guest,initial);
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';
  const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={id:'native_rectangle_replay',revision:0,type:'batch',actions:[rectangle]};
  const result=await request(body);const reply=await result.json();assert.equal(result.status,200,JSON.stringify(reply));
  const saved=app.store.city('cape-trinity',1027);assert.deepEqual(JSON.parse(saved.state).roads,JSON.parse(city.serialize()).roads);assert.equal(JSON.parse(saved.state).cash,city.cash);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  assert.equal((await request({id:'bad_rectangle_flag',revision:1,...rectangle,square:'yes'})).status,400);
  assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close();}
});
