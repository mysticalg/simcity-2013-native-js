import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RegionClient} from '../src/multiplayer.js';
test('guest credentials become durable before region loading completes or fails',async()=>{
 const client=new RegionClient('https://region.test/',{identity:'existing'});let persisted,release;
 client.request=async path=>path==='session'?{identity:'existing',token:'retained-token',displayName:'Mayor'}:new Promise((resolve,reject)=>release=()=>reject(Error('region unavailable')));
 client.connect=()=>{};
 client.addEventListener('change',event=>{if(event.detail.type==='session')persisted={identity:client.identity,token:client.token};});
 const starting=client.start();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(persisted,{identity:'existing',token:'retained-token'});release();await assert.rejects(starting,/region unavailable/);
 assert.equal(client.token,'retained-token');
});
test('a mismatching session never persists replacement identity over cached ownership',async()=>{
 const client=new RegionClient('https://region.test/',{identity:'original',token:'original-token'});let saved=false;
 client.request=async()=>({identity:'different',token:'different-token'});client.addEventListener('change',event=>{if(event.detail.type==='session')saved=true;});
 await assert.rejects(client.start(),/identity changed/);assert.equal(saved,false);assert.equal(client.identity,'original');assert.equal(client.token,'original-token');assert.equal(client.online,false);
});
