import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {City,nearestOnRoad}from '../src/simulation.js';
import {constructionFrame,snapInFrame,constructionGrid}from '../src/construction-grid.js';
const json=p=>JSON.parse(readFileSync('assets/'+p));
test('building road alignment snaps in the same oblique frame as guides and quarter-turns remain available',()=>{
 const angle=Math.PI/6,road={id:0,gateway:true,a:{x:-200,y:-100},b:{x:200,y:-100+400*Math.tan(angle)}};
 const c=new City(json('catalog.json'),json('rules/economy.json'),{roadTypes:json('roads/catalog.json'),roads:[road]}),point={x:-40,y:35},near=nearestOnRoad(point,[road]),frame=constructionFrame(near),centre=snapInFrame(point,frame),park=c.catalog.find(a=>a.id==='beaa1c33-beaa1c33');
 const base=c.parcel(point,'civic',0,park.id,true),turned=c.parcel(point,'civic',Math.PI/2,park.id,true);
 assert.ok(Math.abs(Math.sin(base.angle-angle))<1e-8);assert.deepEqual({x:base.x,y:base.y},centre);assert.ok(Math.abs(turned.angle-base.angle-Math.PI/2)<1e-8);
 const before=c.serialize();const plan=c.placementPlan(base);assert.ok(plan.ok,plan.message);assert.equal(c.serialize(),before);assert.ok(c.plop(point,'civic',0,park.id,false,true).ok);assert.equal(c.lots[0].angle,base.angle);assert.equal(c.lots[0].x,base.x);assert.equal(c.lots[0].y,base.y);
 const original=c.parcel(point,'civic',.2,park.id);assert.equal(original.angle,.2,'legacy commands retain absolute rotations');
});
test('construction grid is bounded, terrain draped and stable inside a snapped cell',()=>{
 const frame={x:17,y:33,angle:.43},p={x:20,y:40},height=(x,y)=>x*y/1000,a=constructionGrid(frame,p,height),b=constructionGrid(frame,p,height);
 assert.equal(a.length,7200);assert.deepEqual(a,b);assert.deepEqual(snapInFrame(snapInFrame(p,frame),frame),snapInFrame(p,frame));
 for(let i=0;i<a.length;i+=3)assert.ok(Math.abs(a[i+2]-height(a[i],a[i+1])-.65)<1e-4);
 assert.deepEqual(constructionFrame(null),{x:0,y:0,angle:0});assert.deepEqual(snapInFrame({x:11,y:22},constructionFrame(null)),{x:8,y:24});
});
