import{test}from'node:test';import assert from'node:assert/strict';import{createRegionServer}from'../server/app.js';
test('Pages guests play without a login; Open editors keep creator ownership and Protected blocks queued edits',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));try{
 const base='http://127.0.0.1:'+app.server.address().port,pages='https://mysticalg.github.io',path='regions/cape-trinity/cities/1027';
 const req=async(path,body,token,origin=pages)=>{const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});return{status:r.status,cors:r.headers.get('access-control-allow-origin'),data:await r.json()}};
 const a=(await req('session',{})).data,b=(await req('session',{})).data;assert.ok(a.token);assert.notEqual(a.identity,b.identity);
 assert.equal((await req(path+'/claim',{},a.token)).data.ok,true);assert.equal(app.store.city('cape-trinity',1027).protected,0);
 await req('profile',{displayName:'City maker'},a.token);let city=(await req(path,undefined,b.token)).data;assert.equal(city.mine,false);assert.equal(city.editable,true);assert.equal(city.creatorName,'City maker');
 assert.equal((await req(path+'/permissions',{revision:0,id:'not_owner_permission',protected:true},b.token)).data.code,'not_owner');
 assert.equal((await req(path+'/commands',{revision:0,id:'open_editor_change',type:'tax',value:10},b.token)).data.ok,true);
 assert.equal(app.store.city('cape-trinity',1027).owner,a.identity);
 assert.equal((await req(path+'/permissions',{revision:1,id:'owner_lock_city',protected:true},a.token)).data.ok,true);
 assert.equal((await req(path+'/commands',{revision:1,id:'offline_queued_change',type:'tax',value:11},b.token)).data.code,'not_owner');
 assert.equal((await req(path+'/reset',{revision:2,id:'visitor_reset_locked',confirm:true},b.token)).data.code,'not_owner');
 assert.equal((await req(path+'/permissions',{revision:2,id:'owner_unlock_city',protected:false},a.token)).data.ok,true);
 assert.equal((await req(path+'/commands',{revision:1,id:'offline_queued_change',type:'tax',value:11},b.token)).data.code,'stale_revision');
 assert.equal((await req(path+'/reset',{revision:3,id:'open_editor_reset',confirm:true},b.token)).data.ok,true);assert.equal(app.store.city('cape-trinity',1027).owner,a.identity);
 assert.equal((await req('session',{},'x'.repeat(43))).status,401);
 const forbidden=await req('session',{},undefined,'https://evil.test');assert.equal(forbidden.status,403);assert.equal(forbidden.cors,null);
 const preflight=await fetch(base+'/api/'+path+'/commands',{method:'OPTIONS',headers:{Origin:pages,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),pages);
 }finally{await app.close()}
});
