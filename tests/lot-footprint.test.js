import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {containsLot,lotsOverlap} from '../src/lot-footprint.js';
import {City} from '../src/simulation.js';
const json=p=>JSON.parse(readFileSync(new URL('../assets/'+p,import.meta.url)));
const catalog=json('catalog.json'),economy=json('rules/economy.json'),roadTypes=json('roads/catalog.json');
const make=roads=>new City(catalog,economy,{roads,roadTypes});
const park=catalog.find(a=>a.id==='beaa1c33-beaa1c33');
const lot=(x=0,y=0)=>({asset:park.id,category:'civic',x,y,w:56/Math.sqrt(2),h:56/Math.sqrt(2),angle:Math.PI/4,grown:true,occupancy:1,id:1});

test('rotated original lot picking rejects empty AABB corners and demolition follows the same footprint',()=>{
 const c=make([]),l=lot();c.lots=[l];
 assert.equal(containsLot({x:19,y:0},l,park.size),false);
 assert.equal(c.lotAt({x:19,y:0}),undefined);assert.equal(c.bulldoze({x:19,y:0}).ok,false);assert.equal(c.lots.length,1);
 const point={x:4/Math.sqrt(2),y:20/Math.sqrt(2)};assert.equal(c.lotAt(point),l);
 assert.equal(c.bulldoze(point).ok,true);assert.equal(c.lots.length,0);
 assert.equal(c.lotAt({x:NaN,y:0}),undefined);
});

test('oriented overlap permits adjacent rotated lots while rejecting a real overlap and containing lots',()=>{
 const a=lot(),b=lot(-25/Math.sqrt(2),25/Math.sqrt(2));
 assert.ok(Math.abs(a.x-b.x)<a.w);assert.ok(Math.abs(a.y-b.y)<a.h);
 assert.equal(lotsOverlap(a,park.size,b,park.size),false);
 assert.equal(lotsOverlap(a,park.size,lot(-20/Math.sqrt(2),20/Math.sqrt(2)),park.size),true);
 assert.equal(lotsOverlap(a,[144,144],b,park.size),true);
 const c=make([{id:0,gateway:true,a:{x:-400,y:-48},b:{x:400,y:-48}}]);c.lots=[a];
 assert.notEqual(c.canPlace(b),'This lot is occupied.');
 assert.equal(c.canPlace(lot()),'This lot is occupied.');
});

test('wide road outer edges can be selected and bulldozed without extending through empty ground',()=>{
 const road={id:1,sourceEntry:0x82e62ca6,a:{x:0,y:0},b:{x:128,y:0}},c=make([road]);
 assert.equal(c.roadAt({x:64,y:23}).road.id,1);assert.equal(c.roadAt({x:64,y:25}),null);
 assert.equal(c.roadAt({x:-1,y:0}),null);assert.equal(c.roadAt({x:-1,y:0},2).road.id,1);
 assert.equal(c.bulldoze({x:64,y:23}).ok,true);assert.equal(c.roads.length,0);
 const gateway=make([{...road,gateway:true}]);assert.equal(gateway.bulldoze({x:64,y:23}).ok,false);
 assert.equal(gateway.roads.length,1);
});

test('a narrow nearby road cannot intercept picking outside its own rendered footprint',()=>{
 const wide={id:1,sourceEntry:0x82e62ca6,a:{x:0,y:0},b:{x:128,y:0}},narrow={id:2,sourceEntry:0x13e5fc33,a:{x:0,y:38},b:{x:128,y:38}};
 const c=make([narrow,wide]);assert.equal(c.roadAt({x:64,y:23}).road.id,1);
 assert.equal(c.bulldoze({x:64,y:23}).ok,true);assert.deepEqual(c.roads,[narrow]);
});
