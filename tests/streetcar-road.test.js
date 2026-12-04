import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roadSurfaces} from '../src/road-surfaces.js';
import {RoadProjection} from '../src/road-projection.js';
import {buildRoadNetwork,laneTable} from '../src/road-network.js';
const json=p=>JSON.parse(readFileSync(new URL('../assets/roads/'+p,import.meta.url)));
const profiles=json('catalog.json'),traffic=json('traffic-runtime.json');

test('streetcar avenue includes all four original rail ribbons and a separate original rail handler',()=>{
 const profile=profiles.paths['6fb8287e'],rails=profile.ribbons.filter(r=>r.texture==='9842b1a9');
 assert.equal(profile.ribbons.length,9);assert.equal(rails.length,4);
 assert.deepEqual(rails.map(r=>r.offset[0]).sort((a,b)=>a-b),[-4,-3.5,3.5,4]);
 assert.deepEqual(rails.map(r=>r.rotation[1]),[1,1,1,-1]);
 const road={id:0,gateway:true,sourceEntry:0x6fb8287e,a:{x:0,y:0},b:{x:64,y:0}},tramHandler=2789071991;
 assert.equal(laneTable(traffic,road).lanesPerDirection,3);
 assert.equal(laneTable(traffic,road,tramHandler).lanesPerDirection,1);
 assert.equal(buildRoadNetwork([road],traffic,tramHandler).edges.length,1);
 assert.equal(buildRoadNetwork([{...road,sourceEntry:0x82e62ca6}],traffic,tramHandler).edges.length,0);
 const mesh=roadSurfaces([road],profiles).batches.get('9842b1a9');
 assert.ok(mesh.indices.length>0);
 const z=mesh.positions.filter((_,i)=>i%3===2);assert.ok(Math.max(...z)-Math.min(...z)>.1,'banked original rails retain their transverse height');
});

test('terrain projection preserves a banked ribbon height instead of flattening it to one corner',()=>{
 const height=(x,y)=>100-x*y,bank=x=>.16+.01*x;
 const positions=[0,0,100+bank(0),8,0,100+bank(8),8,8,36+bank(8),0,8,100+bank(0)];
 const out=new RoadProjection(height,{origin:[0,0]}).project({positions,uv:[0,0,1,0,1,1,0,1],indices:[0,1,2,0,2,3]});
 for(let i=0;i<out.positions.length;i+=3){
  const [x,y,z]=out.positions.slice(i,i+3),ground=x+y<=8?100:164-8*x-8*y;
  assert.ok(Math.abs(z-ground-bank(x))<1e-7);
 }
 const projection=new RoadProjection(height,{origin:[0,0]});
 const road={sourceEntry:0x6fb8287e,a:{x:0,y:0},b:{x:64,y:0}};
 const first=roadSurfaces([road],profiles,height,projection);assert.equal(first.batches.size,3);
 assert.deepEqual(roadSurfaces([road],profiles,height,projection),first);assert.equal(projection.hits,1);
});
