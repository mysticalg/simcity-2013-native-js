import {createRegionServer} from '../server/app.js';
import {HeightField} from '../src/terrain.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {replayCityCommand} from '../src/offline-city.js';
import {appendFreeformAnchor} from '../src/road-freeform-fit.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const make=terrain=>new City(json('catalog.json'),json('rules/economy.json'),{terrain,roadTypes:json('roads/catalog.json'),trafficRules:json('roads/traffic-runtime.json'),drawingRules:json('roads/drawing-runtime.json'),roads:[{id:0,gateway:true,a:{x:-128,y:-400},b:{x:0,y:-400},sourceEntry:0x13e5fc33}]});
const anchors=Array.from({length:49},(_,i)=>({x:i*6,y:-400+70*Math.sin(i/8)})),command={type:'road-freeform',anchors,sourceEntry:0x13e5fc33};
test('winding road construction previews atomically and survives exact save/offline replay',()=>{
 const city=make(),before=city.serialize(),plan=city.roadFreeformPlan(anchors,command.sourceEntry);
 assert.ok(plan.ok,plan.message);assert.equal(city.serialize(),before);assert.ok(plan.points.length>5);assert.ok(plan.points.length<anchors.length);
 assert.ok(plan.points.some(p=>p.y>-350));assert.ok(plan.points.some(p=>p.y<-450));
 assert.ok(city.roadFreeform(anchors,command.sourceEntry).ok);assert.equal(city.cash,50000-plan.cost);assert.equal(city.roads.length,plan.points.length);
 const restored=make();restored.restore(city.serialize());assert.equal(restored.serialize(),city.serialize());
 const replay=make();replayCityCommand(replay,command);assert.equal(replay.serialize(),city.serialize());
 for(const alter of [c=>{c.cash=1},c=>{c.terrain={height:()=>0,dryFootprint:(x,y)=>x<100}},c=>{c.drawingRules=null}]){
  const c=make();alter(c);const original=c.serialize();assert.equal(c.roadFreeform(anchors,command.sourceEntry).ok,false);assert.equal(c.serialize(),original);
 }
 for(const input of [[],[{x:NaN,y:0},anchors[1]],[anchors[0],{x:1025,y:0}],Array(1025).fill(anchors[0])])assert.equal(make().roadFreeformPlan(input,command.sourceEntry).ok,false);
});
test('unattached native anchor filtering retains bends and prunes redundant mouse samples',()=>{
 const points=[];for(const p of [[0,0,0],[.1,0,0],[1,0,0],[2,0,0],[3,1,0],[4,0,0]])appendFreeformAnchor(points,p);
 assert.deepEqual(points,[[0,0,0],[2,0,0],[3,1,0],[4,0,0]]);
});
test('new menu circle limits coexist with legacy pending geometry',()=>{
 const c=make(),a={x:200,y:0},b={x:600,y:72},entry=command.sourceEntry;
 const old=c.roadCirclePlan(a,b,entry,false,false,0),current=c.roadCirclePlan(a,b,entry,false,false,1);
 assert.ok(old.ok,old.message);assert.equal(current.ok,false,'Recovered menu aspect ratio rejects an ellipse accepted by the old fallback');
 b.y=120;
 for(const drawingPolicy of [undefined,1]){const replay=make(),direct=make();replayCityCommand(replay,{type:'road-circle',a,b,sourceEntry:entry,constrain:false,...(drawingPolicy?{drawingPolicy}:{})});direct.roadCircle(a,b,entry,false,false,drawingPolicy??0);assert.equal(replay.serialize(),direct.serialize());}
});
test('server accepts identical whole winding roads once and rejects malformed input without revision changes',async()=>{
 const manifest=json('regions/cape-trinity/region.json'),site=manifest.sites.find(s=>s.uid===1027),bytes=readFileSync('assets/regions/cape-trinity/'+site.terrain.file),terrain=new HeightField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),site.terrain,manifest);
 let city,action;
 for(const x of [0,256,-256,512,-512])for(const y of [0,256,-256,512,-512]){
  if(city)continue;const candidate=make(terrain);candidate.roads=[];
  const next={...command,anchors:anchors.map(p=>({x:p.x+x,y:p.y+400+y}))};
  if(candidate.roadFreeformPlan(next.anchors,next.sourceEntry).ok){city=candidate;action=next;}
 }
 assert.ok(city,'One dry original-terrain fixture required');const initial=city.serialize();replayCityCommand(city,action);
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 try{
  const session=app.store.createSession();app.store.claim('cape-trinity',1027,session.guest,initial);
  const base='http://127.0.0.1:'+app.server.address().port,url=base+'/api/regions/cape-trinity/cities/1027/commands';
  const request=body=>fetch(url,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const body={id:'native_winding_replay',revision:0,type:'batch',actions:[action]},result=await request(body),reply=await result.json();assert.equal(result.status,200,JSON.stringify(reply));
  const saved=app.store.city('cape-trinity',1027);assert.deepEqual(JSON.parse(saved.state).roads,JSON.parse(city.serialize()).roads);assert.equal(JSON.parse(saved.state).cash,city.cash);
  assert.equal((await(await request(body)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,saved.state);
  for(const bad of [null,[],[{x:NaN,y:0},anchors[1]],Array(1025).fill(anchors[0])])assert.equal((await request({id:'bad_winding_'+String(bad?.length),revision:1,...command,anchors:bad})).status,400);
  assert.equal(app.store.city('cape-trinity',1027).revision,1);
 }finally{await app.close();}
});
