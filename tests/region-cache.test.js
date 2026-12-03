import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RegionClient} from '../src/multiplayer.js';
test('regional snapshots stay cached for five minutes, not thirty seconds',async()=>{
 const originalFetch=globalThis.fetch,originalNow=Date.now;let time=0,requests=0;
 globalThis.fetch=async()=>{requests++;return new Response(JSON.stringify([{id:'cape-trinity',sites:[]}]),{status:200});};Date.now=()=>time;
 try{
  const client=new RegionClient(new URL('https://example.test/simcity/'));
  await client.regions();time=30000;await client.regions();time=299999;await client.regions();assert.equal(requests,1);
  time=300000;await client.regions();assert.equal(requests,2);
  await client.regions(true);assert.equal(requests,3);
 }finally{globalThis.fetch=originalFetch;Date.now=originalNow;}
});
