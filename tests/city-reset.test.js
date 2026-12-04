import {test}from 'node:test';
import assert from 'node:assert/strict';
import {createRegionServer}from '../server/app.js';
test('owner reset recovers invalid saved data, retains claim and original site layout, and is idempotent',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 try{
  const owner=app.store.createSession(),visitor=app.store.createSession(),base='http://127.0.0.1:'+app.server.address().port;
  const request=(path,body,session=owner,origin=base)=>fetch(base+'/api/regions/cape-trinity/cities/1027/'+path,{method:'POST',headers:{Origin:origin,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await(await request('claim',{})).json()).ok,true);
  const initial=app.store.city('cape-trinity',1027),original=JSON.parse(initial.state);
  app.store.db.prepare('UPDATE sites SET state=? WHERE region=? AND uid=?').run('{broken','cape-trinity',1027);
  app.store.db.exec('UPDATE sites SET protected=1');
  const command={confirm:true,revision:0,id:'reset_original_city'};
  assert.equal((await(await request('reset',command,visitor)).json()).code,'not_owner');
  assert.equal((await request('reset',command,owner,'https://wrong.example')).status,403);
  assert.equal((await request('reset',{...command,confirm:false})).status,400);
  assert.equal((await(await request('reset',{...command,revision:1})).json()).code,'stale_revision');
  assert.equal(app.store.city('cape-trinity',1027).state,'{broken');
  assert.equal((await(await request('reset',command)).json()).revision,1);
  const reset=app.store.city('cape-trinity',1027);assert.equal(reset.owner,owner.guest);assert.deepEqual(JSON.parse(reset.state),original);
  assert.ok(original.roads.length>1);assert.ok(original.roads.every(r=>r.gateway));assert.equal(original.lots.length,0);assert.equal(original.cash,50000);
  assert.equal((await(await request('reset',command)).json()).revision,1);assert.equal(app.store.city('cape-trinity',1027).state,reset.state);
  const edit=await request('commands',{id:'old_tab_save_after_reset',revision:0,type:'speed',value:3});assert.equal((await edit.json()).code,'stale_revision');
  assert.equal(app.store.city('cape-trinity',1027).state,reset.state);assert.equal(app.store.city('cape-trinity',1026).owner,null);
 }finally{await app.close()}
});
