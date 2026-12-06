import {createRegionServer} from '../server/app.js';import {HeightField} from '../src/terrain.js';
import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{City}from'../src/simulation.js';import{replayCityCommand}from'../src/offline-city.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const make=(terrain)=>new City(json('catalog.json'),json('rules/economy.json'),{terrain,roadTypes:json('roads/catalog.json'),trafficRules:json('roads/traffic-runtime.json'),roads:[{id:0,gateway:true,a:{x:-128,y:-400},b:{x:0,y:-400},sourceEntry:0x13e5fc33}]});
const command={type:'road-circle',a:{x:0,y:-400},b:{x:192,y:-272},sourceEntry:0x13e5fc33};
test('circle and ellipse create closed source-sampled loops with one charge and exact saved/offline replay',()=>{
 for(const constrain of [true,false]){
  const city=make(),before=city.serialize(),plan=city.roadCirclePlan(command.a,command.b,command.sourceEntry,false,constrain);assert.ok(plan.ok,plan.message);assert.equal(city.serialize(),before);
  assert.deepEqual(plan.points[0],plan.points.at(-1));assert.ok(plan.points.length>8);
  const xs=plan.points.map(p=>p.x),ys=plan.points.map(p=>p.y),width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);assert.equal(Math.round(width/height*100),constrain?100:150);
  assert.equal(city.roadCircle(command.a,command.b,command.sourceEntry,false,constrain).ok,true);assert.equal(city.cash,50000-plan.cost);assert.equal(city.roads.length,plan.points.length);
  const restored=make();restored.restore(city.serialize());assert.equal(restored.serialize(),city.serialize());const replay=make();replayCityCommand(replay,{...command,constrain});assert.equal(replay.serialize(),city.serialize());
 }
});
test('whole-loop bounds, terrain, cash and degenerate failures cannot partially alter a city',()=>{
 for(const alter of [c=>{c.cash=10},c=>{c.terrain={height:()=>0,dryFootprint:(x,y)=>x<100}},c=>{c.roads.push(...Array.from({length:4998},(_,i)=>({id:i+1,a:{x:-900,y:-900},b:{x:-800,y:-900}}))) }]){const city=make();alter(city);const before=city.serialize();assert.equal(city.roadCircle(command.a,command.b,command.sourceEntry).ok,false);assert.equal(city.serialize(),before);}
 const city=make();for(const b of [{x:NaN,y:0},{x:2000,y:0},command.a,{x:1000,y:900}]){const before=city.serialize();assert.equal(city.roadCircle(command.a,b,command.sourceEntry).ok,false);assert.equal(city.serialize(),before);}
});

test('server and offline replay agree on an atomic circle; retries charge once and malformed commands leave revision intact',async()=>{
 const manifest=json('regions/cape-trinity/region.json'),site=manifest.sites.find(s=>s.uid===1027),bytes=readFileSync('assets/regions/cape-trinity/'+site.terrain.file),terrain=new HeightField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),site.terrain,manifest);
 let city,circle;
 for(const x of [0,256,-256,512,-512])for(const y of [0,256,-256,512,-512]){
  if(city)continue;const candidate=make(terrain);candidate.roads=[{id:0,gateway:true,a:{x:x-128,y},b:{x,y},sourceEntry:0x13e5fc33}];
  const next={...command,a:{x,y},b:{x:x+192,y:y+128}};
  if(candidate.roadCirclePlan(next.a,next.b,next.sourceEntry).ok){city=candidate;circle=next;}
 }
 assert.ok(city,'Bundled original terrain must provide one dry circle fixture');
 const initial=city.serialize();replayCityCommand(city,circle);
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();app.store.claim('cape-trinity',1027,session.guest,initial);
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';
  const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={id:'native_circle_replay',revision:0,type:'batch',actions:[circle]};
  const result=await request(body);const reply=await result.json();assert.equal(result.status,200,JSON.stringify(reply));
  const saved=app.store.city('cape-trinity',1027);assert.deepEqual(JSON.parse(saved.state).roads,JSON.parse(city.serialize()).roads);assert.equal(JSON.parse(saved.state).cash,city.cash);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  assert.equal((await request({id:'bad_circle_flag',revision:1,...circle,constrain:'yes'})).status,400);
  assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close();}
});
