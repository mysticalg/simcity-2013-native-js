import{test}from'node:test';import assert from'node:assert/strict';import{RegionClient}from'../src/multiplayer.js';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const regions=[{id:'cape-trinity',sites:[{uid:1027,mine:true,claimed:true}]}];
const fixture=()=>{const c=new RegionClient('https://example.test/simcity/',{identity:'original',token:'credential',storage:storage()});c.connect=()=>{};c.cache.write('regions',regions);c.cache.write('city',{uid:1027,revision:3,mine:true,state:{format:1,roads:[],lots:[]}},'cape-trinity',1027);return c;};
test('cached startup and city opening do not wait for or issue an API request',async()=>{
 const original=globalThis.fetch;let requests=0;try{globalThis.fetch=()=>{requests++;return new Promise(()=>{})};const c=fixture();assert.deepEqual(await c.start({preferCache:true}),regions);assert.deepEqual(await c.regions(),regions);const city=await c.city('cape-trinity',1027);assert.equal(city.unverified,true);assert.equal(city.offline,false);assert.equal(c.connectionState,'checking');assert.equal(requests,0);}finally{globalThis.fetch=original;}
});
test('a failed background check confirms offline once and cached browsing adds no retries',async()=>{
 const original=globalThis.fetch;let requests=0,offline=0;try{globalThis.fetch=async()=>{requests++;throw Error('Network unavailable')};const c=fixture();c.addEventListener('change',e=>{if(e.detail.type==='offline')offline++});await c.start({preferCache:true});assert.deepEqual(await c.start(),regions);assert.equal(c.connectionState,'offline');assert.equal((await c.city('cape-trinity',1027)).offline,true);await c.regions(true);assert.equal(requests,1);assert.equal(offline,1);}finally{globalThis.fetch=original;}
});
test('overlapping reconnect checks share one request and do not change the guest identity',async()=>{
 const original=globalThis.fetch;let release,requests=0;try{globalThis.fetch=async()=>{requests++;if(requests===1)return await new Promise(resolve=>release=()=>resolve(Response.json({identity:'original'})));return Response.json(regions)};const c=fixture(),a=c.start(),b=c.start();assert.equal(requests,1);release();await Promise.all([a,b]);assert.equal(requests,2);assert.equal(c.online,true);assert.equal(c.identity,'original');}finally{globalThis.fetch=original;}
});
test('an unexpected guest identity cannot adopt or publish the original cached city',async()=>{
 const original=globalThis.fetch;try{globalThis.fetch=async()=>Response.json({identity:'different',token:'replacement'});const c=fixture();assert.deepEqual(await c.start(),regions);assert.equal(c.identity,'original');assert.equal(c.token,'credential');assert.equal(c.cache.identity,'original');assert.equal(c.lastError.status,401);assert.equal(c.online,false);assert.equal((await c.city('cape-trinity',1027)).revision,3);}finally{globalThis.fetch=original;}
});
