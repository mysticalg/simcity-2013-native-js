import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRegionServer} from "../server/app.js";
import {City} from "../src/simulation.js";
import {HeightField,bootstrapRoads} from "../src/terrain.js";
const json=p=>JSON.parse(readFileSync(p));
test("server replay keeps a utility toggle single-use on retries and rejects visitor edits",async()=>{
 const catalog=json('assets/catalog.json'),rules=json('assets/rules/economy.json'),unitControls=json('assets/rules/unit-controls.json'),roadTypes=json('assets/roads/catalog.json'),trafficRules=json('assets/roads/traffic-runtime.json');
 const dir='assets/regions/cape-trinity/',region=json(dir+'region.json'),site=region.sites.find(s=>s.uid===1027),raw=readFileSync(dir+site.terrain.file);
 const terrain=new HeightField(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),site.terrain,region),roads=bootstrapRoads(json(dir+site.paths).curves),city=new City(catalog,rules,{terrain,roads,roadTypes,trafficRules,unitControls});
 let point,rotation=0;
 for(const road of roads){
  const angle=Math.atan2(road.b.y-road.a.y,road.b.x-road.a.x);
  for(const side of [-1,1])for(const distance of [72,80,88]){
   const p={x:(road.a.x+road.b.x)/2-Math.sin(angle)*distance*side,y:(road.a.y+road.b.y)/2+Math.cos(angle)*distance*side};
   if(!city.canPlace(city.parcel(p,'power',angle))){point=p;rotation=angle;break;}
  }
  if(point)break;
 }
 assert.ok(point,'Native city needs a valid utility location');assert.equal(city.plop(point,'power',rotation).ok,true);const lotId=city.lots[0].id;
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
 const request=async(path,cookie,body)=>{const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,cookie:response.headers.get('set-cookie')?.split(';')[0],data:await response.json()}};
 try{
  const owner=(await request('/api/session',null,{})).cookie,visitor=(await request('/api/session',null,{})).cookie,path='/api/regions/cape-trinity/cities/1027';
  assert.equal((await request(path+'/claim',owner,{})).data.ok,true);
  app.store.db.exec('UPDATE sites SET protected=1');
  const build={id:'native_switch_build',revision:0,type:'batch',actions:[{type:'plop',category:'power',point,rotation},{type:'toggle',lotId}]};
  assert.equal((await request(path+'/commands',owner,build)).data.ok,true);
  assert.equal((await request(path+'/commands',owner,build)).data.revision,1,'A retry must not toggle the native switch back on');
  const saved=(await request(path,visitor)).data;assert.equal(saved.revision,1);assert.ok(saved.state.lots[0].unitControls.units.every(u=>!u.open&&u.amount===0));assert.equal(saved.state.cash,42000);
  assert.equal((await request(path+'/commands',visitor,{id:'native_switch_intruder',revision:1,type:'toggle',lotId})).data.code,'not_owner');
  assert.equal((await request(path+'/commands',owner,{id:'native_switch_reopen',revision:1,type:'toggle',lotId})).data.ok,true);
  const reopened=(await request(path,visitor)).data;assert.equal(reopened.revision,2);assert.ok(reopened.state.lots[0].unitControls.units.every(u=>u.open&&u.amount===1));assert.equal(reopened.state.cash,42000);
 }finally{await app.close();}
});
