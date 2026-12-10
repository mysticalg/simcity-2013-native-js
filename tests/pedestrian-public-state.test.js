import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeConstructPedestrianPublicState,nativeConstructPedestrianPrimaryPath,nativeConstructPedestrianSpecialNode,nativePedestrianRoadFlags}from'../src/pedestrian-public-state.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-public-state.json',import.meta.url)));
test('fresh walker public queues, true graph identity, geometry and weights match192 complete original compositions',()=>{
 assert.equal(fixture.cases.length,192);
 for(const[i,{input:g,expected:e}]of fixture.cases.entries()){
  const graph={...structuredClone(g),changeCount:0},manager={graph,graphChangeCount:0,nodes:new Map(g.managerNodes.map(n=>[n,{}]))},s=nativeConstructPedestrianPublicState(graph,manager,[{},{},{}],()=>({properties:null}));
  assert.deepEqual(s.primary.map(({nodes,nodeGenerations,generation,styleIndex})=>({nodes,nodeGenerations,generation,styleIndex})),e.primary,'primary'+i);
  assert.deepEqual(s.special.map(n=>n.identity),e.special,'special'+i);assert.deepEqual(s.pointReferences,e.pointReferences,'points'+i);assert.deepEqual(s.pathWeights,e.pathWeights,'weights'+i);
  for(let p=0;p<s.publicStats.length;p++){
   const a=s.publicStats[p],b=e.publicStats[p];assert.equal(a.forcedMode,b.forcedMode,'force'+i+'/'+p);assert.equal(a.flags,b.flags);
   for(const key of['direction','side'])a[key].forEach((n,j)=>assert.ok(Math.abs(n-b[key][j])<=1e-6,'geometry'+i+'/'+p+'/'+key+'/'+j));
   assert.equal(a.mode,null);assert.equal(a.previousMode,null);assert.deepEqual(s.primary[p].queues,[[],[]]);
  }
  assert.equal(s.publicProfiles,s.primary);assert.deepEqual(s.contexts,[]);
 }
});
test('fresh source constructors and real89c080 flags keep capacity and absence distinct',()=>{
 assert.deepEqual(nativeConstructPedestrianPrimaryPath(),{nodes:[0,0],nodeGenerations:[0,0],generation:-1,styleIndex:-1,queues:[[],[]]});
 assert.equal(nativeConstructPedestrianSpecialNode().mode,3);assert.equal(nativePedestrianRoadFlags({properties:null}),0);
 assert.equal(nativePedestrianRoadFlags({properties:new Map([[0xe8147c4e,{type:1,flags:0,value:1}],[0x9ea3d8c9,{type:1,flags:0x10,value:[true]}]])}),0x60000000);
});
