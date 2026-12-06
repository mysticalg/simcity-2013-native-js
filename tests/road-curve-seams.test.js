import{test}from'node:test';import assert from'node:assert/strict';import{roadSurfaces}from'../src/road-surfaces.js';import{RoadProjection}from'../src/road-projection.js';
const catalog={paths:{'13e5fc33':{surfaceWidth:4,ribbons:[{texture:'road',worldSize:[4,8],scale:[1,1,1],rotation:[0,0,0],offset:[0,0,0],uvStart:[0,0],uvEnd:[1,1]}]}}};
const first={id:1,curveSample:true,a:{x:0,y:0},b:{x:10,y:0}},second={id:2,curveSample:true,a:{x:10,y:0},b:{x:20,y:2}};
test('gentle sampled-road joins share both ribbon edges and invalidate when the adjoining road is removed',()=>{
 const projection=new RoadProjection(()=>0),surface=roadSurfaces([first,second],catalog,()=>0,projection).batches.get('road'),theta=Math.atan2(2,10),x=10+2*Math.tan(theta/2);let shared=0;
 for(let i=0;i<surface.positions.length;i+=3)if(Math.hypot(surface.positions[i]-x,surface.positions[i+1]+2)<1e-7)shared++;assert.equal(shared,2,'both chord meshes use the same outer edge at the seam');
 const removed=roadSurfaces([first],catalog,()=>0,projection).batches.get('road');assert.ok(removed.positions.some((v,i)=>i%3===0&&v===10&&removed.positions[i+1]===-2));assert.equal(projection.cache.size,1);
});
test('unmarked straight roads and branched or hairpin curve joins retain their independent cross-sections',()=>{
 const sharp={...second,b:{x:0,y:1}},branch={id:3,a:{x:10,y:0},b:{x:10,y:-10}};
 for(const roads of [[{...first,curveSample:false},second],[first,sharp],[first,second,branch]]){const surface=roadSurfaces(roads,catalog).batches.get('road');assert.ok(surface.positions.some((v,i)=>i%3===0&&v===10&&surface.positions[i+1]===-2));}
});
