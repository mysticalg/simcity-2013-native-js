import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeInitializePedestrianPublicActor,nativePedestrianMotionSubtype}from'../src/pedestrian-public-initialization.js';import{nativeConstructPedestrianActor}from'../src/pedestrian-actor-state.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-public-initialization.json',import.meta.url))),bits=n=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,n,true);return d.getUint32(0,true);};
test('192 whole public walker actor initializers preserve real side, only-previous cursor clamp, scale/speed RNG, flags and source reset',()=>{
 assert.equal(fixture.cases.length,192);for(const[index,{input:r,expected}]of fixture.cases.entries()){
  const actor=nativeConstructPedestrianActor({});actor.flags=r.flags;const raw=[bits(r.parameter),bits(r.parameter),bits(.5),bits(.5),7],queues=[[],[]];queues[r.direction]=Array.from({length:r.queueIndex},()=>[0,0,0,0,3]);queues[r.direction].push(raw);const random={word:r.randomWord},state={actors:new Map([[7,actor]]),shapes:[{field10:r.scale[0],field14:r.scale[1]}],primary:[{nodes:[0,1],queues}],roadGraph:r.graph,numericProfiles:[r.profile],roadRandom:random};
  nativeInitializePedestrianPublicActor(state,{entryIndex:0,sinkIndex:2,queueIdentity:r.direction,maxSpeed:r.maxSpeed,position:r.position},7,r.queueIndex,{
   prepareActor:()=>{},entryIdentity:()=>r.identity,transactionReference:()=>({slot:7,stamp:19}),resolveTransactionReference:()=>r.valid?7:-1,sinkForIndex:()=>({properties:{get:()=>({type:1,flags:0,value:r.sinkFlag})}}),
  });
  const selected=Object.fromEntries(Object.keys(expected.actor).map(key=>[key,actor[key]]));assert.deepEqual({actor:selected,record:raw,randomWord:random.word},expected,`original public actor ${index}`);
 }
});
test('actual original special motion identities retain their source profile rather than being treated as ordinary workers',()=>{
 assert.equal(fixture.subtypeCases.length,118);for(const row of fixture.subtypeCases)assert.equal(nativePedestrianMotionSubtype(row.identity),row.expected);
});
