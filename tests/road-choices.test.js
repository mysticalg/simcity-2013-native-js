import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {laneTable} from '../src/road-network.js';
const json=p=>JSON.parse(readFileSync(new URL('../assets/'+p,import.meta.url)));
const catalog=json('catalog.json'),economy=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=()=>new City(catalog,economy,{roadTypes,trafficRules});
test('constructed native street and avenue choices retain original costs, widths, lanes and save identity',()=>{
 for(const [entry,cost,width,lanes] of [[0x13e5fc33,4,24,1],[0x22a85851,8,24,2],[0x82e62ca6,20,48,3]]){
  const city=make(),cash=city.cash;
  assert.equal(city.road({x:0,y:-400},{x:128,y:-400},entry).ok,true);
  const road=city.roads.at(-1);assert.equal(road.sourceEntry,entry);assert.equal(city.cash,cash-128*cost);assert.equal(city.roadWidth(road),width);assert.equal(laneTable(trafficRules,road).lanesPerDirection,lanes);assert.ok(city.connectedRoads().has(road.id));
  const restored=make();restored.restore(city.serialize());assert.deepEqual(restored.roads,city.roads);assert.equal(restored.cash,city.cash);
 }
});
test('wide roads check their recovered footprint and invalid road types cannot spend or mutate',()=>{
 const city=make(),before=city.serialize();
 for(const entry of [0xf6f599e2,0x6f3f4505,123,'82e62ca6',null]){assert.equal(city.road({x:0,y:-400},{x:128,y:-400},entry).ok,false);assert.equal(city.serialize(),before);}
 const footprints=[];city.terrain={dryFootprint:(x,y,w,h)=>{footprints.push([w,h]);return false;}};
 assert.equal(city.road({x:0,y:-400},{x:128,y:-400},0x82e62ca6).ok,false);assert.deepEqual(footprints[0],[48,48]);assert.equal(city.serialize(),before);
});
