import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {Readable} from 'node:stream';
import {createRegionServer} from '../server/app.js';
import {readCitySaveBody,validateCitySave,MAX_CITY_SAVE_BYTES} from '../server/city-save-body.js';

test('a stale frontend cannot discard owned inactive traffic queue storage',()=>{
 const previous={format:1,nativeTraffic:{transport:{road:{primaryBacking:[]}}}},next=structuredClone(previous);let constructed=false;
 delete next.nativeTraffic.transport.road.primaryBacking;
 assert.throws(()=>validateCitySave(previous,next,()=>{constructed=true;}),/invalid_command/);assert.equal(constructed,false);
 const makeCity=state=>({serialize:()=>JSON.stringify(state)});
 assert.equal(validateCitySave(previous,previous,makeCity),JSON.stringify(previous));
 assert.equal(validateCitySave(next,next,makeCity),JSON.stringify(next),'legacy snapshots retain their existing schema');
});
import {City} from '../src/simulation.js';
import {HeightField,bootstrapRoads} from '../src/terrain.js';

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const path='/api/regions/cape-trinity/cities/1027';
const nativeKeys=['nativeUnits','nativeHidden','nativeGlobals','nativeMaps','nativeTraffic'];
async function setup(){
 const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+app.server.address().port;
 const request=async(url,{cookie,body,raw,encoding,method=body!==undefined||raw!==undefined?'POST':'GET'}={})=>{
  const response=await fetch(base+url,{method,headers:{Origin:base,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(encoding?{'Content-Encoding':encoding}:{})},body:raw??(body===undefined?undefined:JSON.stringify(body))});
  return{status:response.status,cookie:response.headers.get('set-cookie')?.split(';')[0],data:await response.json()};
 };
 const owner=(await request('/api/session',{body:{}})).cookie,other=(await request('/api/session',{body:{}})).cookie;
 assert.ok(owner&&other&&owner!==other);
 assert.equal((await request(path+'/claim',{cookie:owner,body:{}})).data.ok,true);
 return{...app,request,owner,other};
}

function utilityPlacement(){
 const folder='assets/regions/cape-trinity/',region=json(folder+'region.json'),site=region.sites.find(row=>row.uid===1027),data=readFileSync(new URL('../'+folder+site.terrain.file,import.meta.url));
 const city=new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{
  terrain:new HeightField(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),site.terrain,region),
  roads:bootstrapRoads(json(folder+site.paths).curves),roadTypes:json('assets/roads/catalog.json'),trafficRules:json('assets/roads/traffic-runtime.json'),unitControls:json('assets/rules/unit-controls.json'),
 });
 for(const road of city.roads){
  const rotation=Math.atan2(road.b.y-road.a.y,road.b.x-road.a.x);
  for(const side of [-1,1])for(const distance of [72,80,88]){
   const point={x:(road.a.x+road.b.x)/2-Math.sin(rotation)*distance*side,y:(road.a.y+road.b.y)/2+Math.cos(rotation)*distance*side};
   if(!city.canPlace(city.parcel(point,'power',rotation)))return{type:'plop',point,category:'power',rotation};
  }
 }
 throw Error('Original site has no valid utility placement');
}
function changedSnapshot(state){
 const next=structuredClone(state),global=next.nativeGlobals.bins.find(row=>row[1]>0);
 assert.ok(global);global[1]--;next.nativeGlobals.controlWords[1]=0x80000000;
 const marker=next.nativeHidden.records[0];assert.ok(marker);marker.countCache[0][0]=-7;marker.clocks[0].clock[0]=9;
 const map=next.nativeMaps.fields[0],definitions=json('assets/rules/residential-maps.json'),site=definitions.sites.find(row=>row.key===next.nativeMaps.origin.site),source=site.fields.find(row=>row.resource===map.resource),raw=readFileSync(new URL('../assets/'+source.file,import.meta.url));
 const value=raw.readInt32LE(12*4);map.changes=[[12,value+1]];map.total=(BigInt(map.total)+1n).toString();map.revision++;
 if(next.nativeUnits.lots.length){
  const lot=next.nativeUnits.lots[0],template=next.nativeUnits.templates.find(row=>row.asset===lot.asset),node=lot.nodes[0],baseline=template.nodes[node.id].bins.find(row=>row[2]>0);
  assert.ok(baseline);const amount=baseline[1]>0?baseline[1]-1:1;
  node.bins=node.bins.filter(row=>row[0]!==baseline[0]);node.bins.push([baseline[0],amount,baseline[2]]);
 }
 return next;
}

test('explicit HTTP checkpoint saves preserve exact native globals, map deltas, source clocks and lot resources without replay',async()=>{
 const app=await setup();
 try{
  const build=await app.request(path+'/commands',{cookie:app.owner,body:{id:'checkpoint_build_utility',revision:0,...utilityPlacement()}});
  assert.equal(build.status,200);assert.equal(build.data.ok,true);
  const before=(await app.request(path,{cookie:app.owner})).data,state=changedSnapshot(before.state),checkpoint={id:'checkpoint_exact_save_01',revision:before.revision,state};
  assert.ok(state.nativeUnits.lots.length>0);
  const saved=await app.request(path+'/save',{cookie:app.owner,body:checkpoint});assert.equal(saved.status,200);assert.equal(saved.data.ok,true);assert.equal(saved.data.revision,before.revision+1);
  const after=(await app.request(path,{cookie:app.other})).data;
  for(const key of nativeKeys)if(state[key])assert.deepEqual(after.state[key],state[key],key+' checkpoint fidelity');
  assert.equal(after.state.minute,state.minute,'Saving must not synthesize simulation ticks');
  const retry=structuredClone(checkpoint);retry.state.nativeGlobals.bins[0][1]=0;
  assert.deepEqual((await app.request(path+'/save',{cookie:app.owner,body:retry})).data,saved.data);
  assert.deepEqual((await app.request(path,{cookie:app.owner})).data.state,after.state,'An idempotent retry must not replace the accepted checkpoint');
  const stale=await app.request(path+'/save',{cookie:app.owner,body:{...checkpoint,id:'checkpoint_stale_save_01'}});
  assert.equal(stale.data.code,'stale_revision');assert.equal(stale.data.revision,after.revision);
  assert.deepEqual((await app.request(path,{cookie:app.owner})).data.state,after.state);
 }finally{await app.close();}
});

test('checkpoint saves preserve Open editing and enforce owner-controlled protection and revision checks',async()=>{
 const app=await setup();
 try{
  const initial=(await app.request(path,{cookie:app.owner})).data,creator=app.store.city('cape-trinity',1027).owner;
  assert.equal(initial.protected,false);
  const shared=await app.request(path+'/save',{cookie:app.other,body:{id:'checkpoint_open_edit_01',revision:0,state:initial.state}});
  assert.equal(shared.data.ok,true);assert.equal(shared.data.revision,1);assert.equal(app.store.city('cape-trinity',1027).owner,creator);
  const locked=await app.request(path+'/permissions',{cookie:app.owner,body:{id:'checkpoint_protect_01',revision:1,protected:true}});
  assert.equal(locked.data.ok,true);assert.equal(locked.data.revision,2);
  const before=(await app.request(path,{cookie:app.owner})).data;
  const denied=await app.request(path+'/save',{cookie:app.other,body:{id:'checkpoint_denied_edit_01',revision:2,state:changedSnapshot(before.state)}});
  assert.equal(denied.status,200);assert.equal(denied.data.code,'not_owner');assert.deepEqual((await app.request(path,{cookie:app.owner})).data,before);
  const ownerSave=await app.request(path+'/save',{cookie:app.owner,body:{id:'checkpoint_owner_edit_01',revision:2,state:before.state}});
  assert.equal(ownerSave.data.ok,true);assert.equal(ownerSave.data.revision,3);
  const after=(await app.request(path,{cookie:app.other})).data;assert.equal(after.protected,true);assert.equal(after.editable,false);assert.equal(app.store.city('cape-trinity',1027).owner,creator);
 }finally{await app.close();}
});

test('dropped or malformed native state is rejected atomically and does not consume the save action ID',async()=>{
 const app=await setup();
 try{
  const before=(await app.request(path,{cookie:app.owner})).data;
  for(const key of nativeKeys.filter(key=>before.state[key])){
   const state=structuredClone(before.state);delete state[key];
   const result=await app.request(path+'/save',{cookie:app.owner,body:{id:'checkpoint_missing_'+key,revision:0,state}});
   assert.equal(result.status,400,key);assert.equal(result.data.error,'invalid_command');assert.deepEqual((await app.request(path,{cookie:app.owner})).data,before,key+' atomic rejection');
  }
  const downgraded=[
   state=>{state.nativeGlobals.resources.pop();state.nativeGlobals.bins.pop();},
   state=>{delete state.nativeGlobals.controlWords;},
   state=>{delete state.nativeHidden.records[0].countCache;},
  ];
  for(const[index,edit]of downgraded.entries()){
   const state=structuredClone(before.state);edit(state);
   const result=await app.request(path+'/save',{cookie:app.owner,body:{id:'checkpoint_partial_downgrade_'+index,revision:0,state}});
   assert.equal(result.status,400,'A checkpoint must not downgrade already-owned native coverage');
   assert.deepEqual((await app.request(path,{cookie:app.owner})).data,before,'Rejected partial native coverage must remain atomic');
  }
  const corrupt=structuredClone(before.state);corrupt.nativeMaps.fields[0].total='-1';
  const id='checkpoint_retry_invalid_01';
  assert.equal((await app.request(path+'/save',{cookie:app.owner,body:{id,revision:0,state:corrupt}})).status,400);
  assert.deepEqual((await app.request(path,{cookie:app.owner})).data,before);
  assert.equal((await app.request(path+'/save',{cookie:app.owner,body:{id,revision:0,state:before.state}})).data.revision,1);
  //The traffic-presence guard is checked before an unsupported/old server
  //can construct a replacement City. Positive live-traffic checkpoint tests
  //also require the production server's native runtime factory to be bound.
  let constructed=false;
  const trafficOwner={...before.state,nativeTraffic:{format:1}};
  assert.throws(()=>validateCitySave(trafficOwner,before.state,()=>{constructed=true;throw Error('Unexpected construction');}),/invalid_command/);
  assert.equal(constructed,false);
 }finally{await app.close();}
});

test('gzip checkpoint endpoint preserves native data and rejects malformed or oversized expanded bodies',async()=>{
 const app=await setup();
 try{
  const before=(await app.request(path,{cookie:app.owner})).data,state=changedSnapshot(before.state),body={id:'checkpoint_gzip_save_01',revision:0,state};
  const result=await app.request(path+'/save',{cookie:app.owner,raw:gzipSync(Buffer.from(JSON.stringify(body))),encoding:'gzip'});
  assert.equal(result.status,200);assert.equal(result.data.ok,true);
  const after=(await app.request(path,{cookie:app.owner})).data;
  for(const key of nativeKeys)if(state[key])assert.deepEqual(after.state[key],state[key]);
  const broken=await app.request(path+'/save',{cookie:app.owner,raw:Buffer.from('broken gzip'),encoding:'gzip'});assert.equal(broken.status,400);
  const unsupported=await app.request(path+'/save',{cookie:app.owner,raw:Buffer.from('{}'),encoding:'br'});assert.equal(unsupported.status,415);
  const expanded=await app.request(path+'/save',{cookie:app.owner,raw:gzipSync(Buffer.alloc(MAX_CITY_SAVE_BYTES+1,32)),encoding:'gzip'});assert.equal(expanded.status,413);assert.equal(expanded.data.error,'body_too_large');
  assert.deepEqual((await app.request(path,{cookie:app.owner})).data,after);
  for(const [encoding,size]of [['identity',MAX_CITY_SAVE_BYTES+1],['gzip',2*1024*1024+1]]){
   const req=Readable.from([Buffer.alloc(size)]);req.headers={'content-encoding':encoding};
   await assert.rejects(()=>readCitySaveBody(req),error=>error.status===413&&error.message==='body_too_large');
  }
 }finally{await app.close();}
});
