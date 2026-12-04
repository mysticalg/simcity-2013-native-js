import {test}from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync}from 'node:fs';
import {createHash}from 'node:crypto';
import {roadSurfaces}from '../src/road-surfaces.js';
import {buildRoadNetwork,shortestRoadRoute}from '../src/road-network.js';
import {cutJunctions,roadJunctionPatches}from '../src/road-junctions.js';
import {RoadProjection}from '../src/road-projection.js';
const profiles=JSON.parse(readFileSync('assets/roads/catalog.json')),traffic=JSON.parse(readFileSync('assets/roads/traffic-runtime.json'));
const road=(id,a,b,sourceEntry=0x13e5fc33)=>({id,a:{x:a[0],y:a[1]},b:{x:b[0],y:b[1]},sourceEntry,gateway:id===0});
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function coverage(batch,x,y){if(!batch)return 0;let n=0;for(let i=0;i<batch.indices.length;i+=3){const p=batch.indices.slice(i,i+3).map(id=>batch.positions.slice(id*3,id*3+2)),signs=p.map((a,j)=>cross(a,p[(j+1)%3],[x,y]));if(signs.every(s=>s>=-1e-7)||signs.every(s=>s<=1e-7))n++}return n}
const surfaces=roads=>roadSurfaces(roads,profiles,()=>0,null,buildRoadNetwork(roads,traffic));

test('X crossings remove curb and marking strips across the opening and have a connected route',()=>{
 const roads=[road(0,[-100,0],[100,0]),road(1,[0,-100],[0,100])],before=roadSurfaces(roads,profiles),after=surfaces(roads);
 assert.ok(coverage(before.batches.get('ca93f86d'),.37,8.17)>0);assert.equal(coverage(after.batches.get('ca93f86d'),.37,8.17),0);
 assert.equal(coverage(after.batches.get('junction-street'),.37,8.17),1);
 assert.equal(coverage(before.batches.get('ca93f86d'),10.1,10.2),2);assert.equal(coverage(after.batches.get('ca93f86d'),10.1,10.2),1,'outside corner paving has one owner');
 const graph=buildRoadNetwork(roads,traffic),start=graph.nodes.findIndex(n=>n.x===-100),end=graph.nodes.findIndex(n=>n.y===100);
 assert.equal(shortestRoadRoute(graph,start,end).distance,200);assert.ok(graph.reachableRoads.has(1));
});
test('T mouths open while the pavement behind the junction stays intact; L corners cover the meeting point',()=>{
 const t=surfaces([road(0,[-100,0],[100,0]),road(1,[0,-100],[0,0])]);
 assert.equal(coverage(t.batches.get('ca93f86d'),.37,-8.17),0);assert.equal(coverage(t.batches.get('ca93f86d'),.37,8.17),1);
 assert.equal(coverage(t.batches.get('junction-street'),.37,-8.17),1);
 const l=surfaces([road(0,[-100,0],[0,0]),road(1,[0,0],[0,100])]);assert.ok(coverage(l.batches.get('junction-street'),-.37,.81)>0);
});
test('street/avenue crossings open the wide curb and median; original tram rails continue through the opening',()=>{
 const roads=[road(0,[-100,0],[100,0],0x82e62ca6),road(1,[0,-100],[0,100])],s=surfaces(roads);
 assert.equal(coverage(s.batches.get('ca93f86d'),.37,22.17),0);assert.equal(coverage(s.batches.get('junction-asphalt'),.37,22.17),1);
 roads[0].sourceEntry=0x6fb8287e;assert.deepEqual(surfaces(roads).batches.get('9842b1a9'),roadSurfaces(roads,profiles).batches.get('9842b1a9'));
});
test('nearby separate roads do not receive a false visual connection and gentle source curve chords keep their ribbons',()=>{
 for(const roads of [[road(0,[-100,0],[0,0]),road(1,[3,-100],[3,-3])],[road(0,[-100,0],[0,0]),road(1,[0,0],[100,5])]])assert.equal(surfaces(roads).batches.has('junction-asphalt'),false);
});
test('oblique crossings open the other road carriageway without leaving a curb strip through it',()=>{
 for(const degrees of [15,30,45,60,120]){
  const a=degrees*Math.PI/180,roads=[road(0,[-200,0],[200,0]),road(1,[-200*Math.cos(a),-200*Math.sin(a)],[200*Math.cos(a),200*Math.sin(a)])],s=surfaces(roads),y=8.17,x=y/Math.tan(a);
  assert.equal(coverage(s.batches.get('ca93f86d'),x,y),0,'curb at '+degrees);assert.ok(coverage(s.batches.get('junction-street'),x,y)>0,'opening at '+degrees);
 }
});
test('triangle subtraction preserves exact remaining area, original UVs and authored offsets over nonplanar ground',()=>{
 const h=(x,y)=>x*y/100,bias=.16,points=[[-20,-20],[20,-20],[20,20],[-20,20]],batch={positions:points.flatMap(([x,y])=>[x,y,h(x,y)+bias]),uv:points.flatMap(([x,y])=>[(x+20)/40,(y+20)/40]),indices:[0,1,2,0,2,3]},before=structuredClone(batch);
 const out=cutJunctions(batch,[{polygon:[[-4,-4],[4,-4],[4,4],[-4,4]],bounds:{minX:-4,maxX:4,minY:-4,maxY:4}}],h);let area=0;
 for(let i=0;i<out.indices.length;i+=3)area+=Math.abs(cross(...out.indices.slice(i,i+3).map(id=>out.positions.slice(id*3,id*3+2))))/2;
 assert.ok(Math.abs(area-1536)<1e-7);assert.equal(coverage(out,.13,.17),0);assert.deepEqual(batch,before);
 const duplicate=cutJunctions(batch,[{polygon:[[-4,-4],[4,-4],[4,-4],[4,4],[-4,4]],bounds:{minX:-4,maxX:4,minY:-4,maxY:4}}],h);
 let duplicateArea=0;for(let i=0;i<duplicate.indices.length;i+=3)duplicateArea+=Math.abs(cross(...duplicate.indices.slice(i,i+3).map(id=>duplicate.positions.slice(id*3,id*3+2))))/2;assert.ok(Math.abs(duplicateArea-1536)<1e-7,'duplicate mask corners cannot duplicate road faces');
 for(const id of new Set(out.indices)){const [x,y,z]=out.positions.slice(id*3,id*3+3);assert.ok(Math.abs(z-h(x,y)-bias)<1e-8);assert.ok(Math.abs(out.uv[id*2]-(x+20)/40)<1e-8);assert.ok(Math.abs(out.uv[id*2+1]-(y+20)/40)<1e-8)}
});
test('adjacent junction openings have no double asphalt fill and terrain caches reuse distant geometry',()=>{
 const close=surfaces([road(0,[-100,0],[100,0]),road(1,[0,-100],[0,100]),road(2,[10,-100],[10,100])]);assert.equal(coverage(close.batches.get('junction-street'),5.17,.37),1);
 const roads=[road(0,[-100,0],[100,0]),road(1,[0,-100],[0,100]),road(2,[500,500],[700,500])],projection=new RoadProjection((x,y)=>x*y/10000);
 roadSurfaces(roads,profiles,projection.height,projection,buildRoadNetwork(roads,traffic));const hits=projection.hits;
 roads.push(road(3,[600,400],[600,600]));roadSurfaces(roads,profiles,projection.height,projection,buildRoadNetwork(roads,traffic));assert.ok(projection.hits-hits>=3);
 roads.pop();roadSurfaces(roads,profiles,projection.height,projection,buildRoadNetwork(roads,traffic));assert.equal(projection.cache.size,4);
});
test('junction pavement is a small original atlas extraction with an unchanged source receipt',()=>{
 const j=profiles.junctionSurface,t=profiles.textures[j.texture],bytes=readFileSync('assets/roads/'+t.file);
 assert.deepEqual(j.source.rectangle,[0,0,64,64]);assert.deepEqual(j.streetSource.rectangle,[832,0,864,64]);const street=profiles.textures[j.streetTexture],streetBytes=readFileSync('assets/roads/'+street.file);assert.equal(createHash('sha256').update(streetBytes).digest('hex'),street.sha256);assert.equal(streetBytes.readUInt32BE(16),32);assert.equal(streetBytes.readUInt32BE(20),64);assert.equal(j.source.atlasSha256,profiles.textures.a855c9a1.sha256);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),t.sha256);assert.equal(bytes.readUInt32BE(16),64);assert.equal(bytes.readUInt32BE(20),64);
});

test('short source curve chords do not truncate a crossing opening',()=>{
 const roads=Array.from({length:20},(_,i)=>road(i,[i*5-50,(i*5-50)**2/1000],[(i+1)*5-50,((i+1)*5-50)**2/1000],0x82e62ca6));roads.push(road(30,[1,-80],[1,80]));
 const s=surfaces(roads);
 for(const y of [-22.17,-8.17,8.17,22.17]){assert.equal(coverage(s.batches.get('ca93f86d'),1.13,y),0);assert.ok(coverage(s.batches.get('junction-asphalt'),1.13,y)>0)}
 const patches=roadJunctionPatches([road(0,[-3,0],[3,0]),road(1,[0,-3],[0,3])],buildRoadNetwork([road(0,[-3,0],[3,0]),road(1,[0,-3],[0,3])],traffic),()=>({width:24,carriageHalf:4}));
 assert.ok(patches[0].polygon.every(([x,y])=>Math.abs(x)<=4&&Math.abs(y)<=4),'walk stops at a real dead end');
});
