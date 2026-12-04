import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City,nearestOnRoad} from '../src/simulation.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
const catalog=json('catalog.json'),economy=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=roads=>new City(catalog,economy,{roadTypes,trafficRules,roads});
const nativeEnd={x:-902,y:166.56640625};
const entrance=()=>[{id:0,a:{x:-1021.6874190979,y:166.42185394328828},b:{...nativeEnd},gateway:true,sourceEntry:0x6f3f4505}];

test('dragging onto the visible native entrance end and a new street edge makes both joins connected',()=>{
 const city=make(entrance());
 assert.equal(city.road({x:-884,y:166.6},{x:-500,y:166.6}).ok,true);
 const first=city.roads.at(-1);assert.deepEqual(first.a,nativeEnd);assert.ok(city.connectedRoads().has(first.id));
 assert.equal(city.road({x:-700,y:185},{x:-700,y:430}).ok,true);
 const second=city.roads.at(-1);assert.ok(nearestOnRoad(second.a,[first]).distance<1e-9);
 assert.ok(city.connectedRoads().has(second.id));
});

test('street and avenue snapping uses their recovered footprints and does not bridge distant gaps',()=>{
 for(const [entry,inside,outside]of [[0x13e5fc33,19,21],[0x82e62ca6,31,33]]){
  const roads=[{id:0,a:{x:0,y:-500},b:{x:0,y:500},gateway:true,sourceEntry:entry}];
  for(const [offset,connects]of [[inside,true],[outside,false]]){
   const city=make(roads);assert.equal(city.road({x:offset,y:0},{x:160,y:0}).ok,true);
   const added=city.roads.at(-1);assert.equal(city.connectedRoads().has(added.id),connects);
   assert.equal(added.a.x===0,connects);
  }
 }
});

test('free-angle roads retain the preview endpoints, price and connections through a save round trip',()=>{
 const city=make(entrance()),a={x:-884,y:166.6},b={x:-500,y:420},preview=city.roadEndpoints(a,b),cash=city.cash;
 assert.equal(city.road(a,b).ok,true);const road=city.roads.at(-1);
 assert.deepEqual(road.a,preview.a);assert.deepEqual(road.b,preview.b);
 assert.notEqual(road.a.x,road.b.x);assert.notEqual(road.a.y,road.b.y);
 assert.equal(cash-city.cash,Math.ceil(Math.hypot(road.b.x-road.a.x,road.b.y-road.a.y)*4));
 const restored=make(entrance());restored.restore(city.serialize());
 assert.deepEqual(restored.roads,city.roads);assert.ok(restored.connectedRoads().has(road.id));
});

test('snapping cannot charge for a duplicate road or bypass occupied-lot clearance',()=>{
 const city=make([{id:0,gateway:true,sourceEntry:0x82e62ca6,a:{x:-500,y:0},b:{x:500,y:0}}]);
 assert.equal(city.plop({x:0,y:50},'r').ok,true);const before=city.serialize();
 assert.equal(city.road({x:-100,y:32},{x:100,y:32}).ok,false);assert.equal(city.serialize(),before);
 assert.equal(city.road({x:-100,y:0},{x:100,y:0}).ok,false);assert.equal(city.serialize(),before);
 assert.equal(city.road({x:NaN,y:0},{x:100,y:100}).ok,false);assert.equal(city.serialize(),before);
});

test('degenerate source segments do not poison an otherwise valid attachment query',()=>{
 const road={a:{x:0,y:0},b:{x:0,y:100}},result=nearestOnRoad({x:5,y:40},[{a:{x:1,y:1},b:{x:1,y:1}},road]);
 assert.equal(result.distance,5);assert.deepEqual(result.point,{x:0,y:40});
});

test('an existing saved entrance gap can be repaired by drawing a short connector',()=>{
 const city=make([...entrance(),{id:1,a:{x:-888,y:168},b:{x:-496,y:168},sourceEntry:0x13e5fc33}]);
 assert.equal(city.connectedRoads().has(1),false);
 assert.equal(city.road({...nativeEnd},{x:-888,y:168}).ok,true);
 assert.equal(city.connectedRoads().has(1),true);
});
