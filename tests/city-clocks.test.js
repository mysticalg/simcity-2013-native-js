import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createRegionServer } from '../server/app.js';
test('owner and spectator watches never advance or persist independent city clocks', async () => {
 const host=await createRegionServer({syncIntervalMs:20});
 await new Promise(r=>host.server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${host.server.address().port}`;
 const session=async()=> (await fetch(base+'/api/session',{method:'POST',headers:{Origin:base}})).headers.get('set-cookie').split(';')[0];
 const sockets=[];
 try {
  const owner=await session(), spectator=await session();
  const req=async(path,body,cookie=owner)=> (await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})).json();
  const paths=[1026,1027].map(uid=>`regions/cape-trinity/cities/${uid}`);
  for(const path of paths) await req(path+'/claim',{});
  const before=await Promise.all(paths.map(p=>req(p)));
  const updated=[1026,1027].map(uid=>host.store.city('cape-trinity',uid).updated);
  for(const cookie of [owner,spectator]) for(const paused of [false,true]) {
   const ws=new WebSocket(base.replace('http:','ws:')+'/ws',{headers:{Origin:base,Cookie:cookie}});
   await once(ws,'message');
   ws.send(JSON.stringify({type:'watch',region:'cape-trinity',uid:1027,paused}));sockets.push(ws);
  }
  await new Promise(r=>setTimeout(r,1200));
  for(const ws of sockets){ws.send(JSON.stringify({type:'watch'}));ws.close();}
  await new Promise(r=>setTimeout(r,60));
  for(let i=0;i<2;i++) {assert.deepEqual((await req(paths[i])).state,before[i].state);assert.equal(host.store.city('cape-trinity',1026+i).updated,updated[i]);}
  host.store.db.exec('UPDATE sites SET protected=1');
  const batch={type:'batch',id:'clock_saved_batch',revision:before[1].revision,actions:[{type:'speed',value:3},{type:'ticks',value:7}]};
  assert.equal((await req(paths[1]+'/commands',batch,spectator)).code,'not_owner');
  assert.equal((await req(paths[1]+'/commands',batch)).ok,true);
  assert.equal((await req(paths[1])).state.minute,before[1].state.minute+7);
  assert.deepEqual((await req(paths[0])).state,before[0].state);
  assert.equal((await req('regions/cape-trinity-3/cities/1026')).claimed,false);
 } finally {for(const ws of sockets)ws.terminate();await host.close();}
});
