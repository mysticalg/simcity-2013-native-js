import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {RegionClient} from '../src/multiplayer.js';
import {RegionCache} from '../src/offline-city.js';

test('one explicit native checkpoint uploads compressed state without frame actions or extra requests',async()=>{
 const previous=globalThis.fetch,requests=[];
 globalThis.fetch=async(url,init)=>{requests.push({url,init});return Response.json({ok:true,revision:8});};
 try{
  const client=new RegionClient('https://example.test/simcity/',{token:'credential',identity:'guest'});
  const state={format:1,nativeTraffic:{core:{remainder:Math.fround(.37)},randomStates:{road:{word:1234}}},lots:Array.from({length:100},(_,id)=>({id,asset:'original',x:32,y:16}))};
  const result=await client.command('cape-trinity',1026,7,{type:'snapshot',state,actions:[{type:'ticks',value:600}]},'same-offline-batch');
  assert.deepEqual(result,{ok:true,revision:8});assert.equal(requests.length,1);
  const {url,init}=requests[0];assert.match(url.href,/cities\/1026\/save$/);assert.equal(init.headers['Content-Encoding'],'gzip');
  const body=JSON.parse(gunzipSync(init.body));
  assert.deepEqual(body,{state,revision:7,id:'same-offline-batch'});
  assert.ok(init.body.byteLength<JSON.stringify(body).length/3,'repeated original state compresses instead of uploading every frame');
 }finally{globalThis.fetch=previous;}
});

test('same-city recovery retains exact fractional state and pending checkpoint through reload and revision commit',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const cache=new RegionCache(storage,'region-backend','guest');
 cache.write('city',{uid:1026,revision:7,state:{format:1}},'cape',1026);
 const state={format:1,nativeTraffic:{core:{word17a0:55,remainder:Math.fround(.317)},randomStates:{road:{word:927}}},nativeGlobals:{bins:[[1,4,9]]}};
 const pending={revision:7,draft:[{type:'native-frame'}],state,offlinePending:true};
 cache.write('draft',pending,'cape',1026);
 cache.write('batch',{batch:{type:'snapshot',state,id:'retry-same-id'},state},'cape',1026);
 const reopened=new RegionCache(storage,'region-backend','guest');
 assert.deepEqual(reopened.pending('cape',1026).state,state);
 assert.equal(reopened.read('batch','cape',1026).batch.id,'retry-same-id');
 const advanced=structuredClone(state);advanced.nativeTraffic.core.remainder=Math.fround(.7);
 reopened.commit('cape',1026,{uid:1026,revision:8,state},{revision:8,draft:[{type:'native-frame'}],state:advanced});
 assert.deepEqual(reopened.pending('cape',1026).state,advanced);
 assert.equal(reopened.read('batch','cape',1026),null);
 assert.equal(new RegionCache(storage,'region-backend','another-guest').pending('cape',1026),null);
});
