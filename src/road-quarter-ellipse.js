import {nativeRoadArcFrame} from './road-arc-frame.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
// 007dc960's wholly-in-bounds sampling branch. Angular values are explicit:
// callers must distinguish directly captured values from derived quadrants.
export function nativeQuarterEllipseSamples(start,tangent,end,{quarter,half},project){
 if(![quarter,half].every(n=>Number.isFinite(n)&&n>0)||typeof project!=='function')throw Error('Quarter-ellipse angles and terrain projection required');
 const frame=nativeRoadArcFrame(start,tangent,end);if(!frame)return [];
 [start,tangent,end]=[start,tangent,end].map(p=>p.map(f));
 const {center,radii}=frame,[first,second]=radii;
 let step=mul(f(Math.acos(frame.cosineLimit)),2);
 if(!(step>0))throw Error('Quarter ellipse exceeds finite sampling range');
 let count=Math.floor(f(f(quarter)/step));if(mul(f(count),step)<sub(f(quarter),f(.001)))count++;
 if(count>4096)throw Error('Quarter ellipse exceeds browser sampling budget');
 const ix=f(1/f(Math.sqrt(add(add(mul(tangent[0],tangent[0]),mul(tangent[1],tangent[1])),f(1e-8)))));
 const tx=mul(tangent[0],ix),ty=mul(tangent[1],ix),nx=f(-ty),ny=tx;
 const rx=sub(start[0],center[0]),ry=sub(start[1],center[1]);
 let ux=mul(rx,f(1/first)),uy=mul(ry,f(1/first)),angle=0;
 if(add(mul(sub(end[0],start[0]),nx),mul(sub(end[1],start[1]),ny))<0){ux=f(-ux);uy=f(-uy);angle=f(half);}
 if(add(mul(sub(end[1],start[1]),f(-rx)),mul(sub(end[0],start[0]),ry))>=0)step=f(-step);
 const points=[];
 for(let i=0;i<=count;i++){
  let point;
  if(i===0)point=[...start];else if(i===count)point=[...end];else{
   const sine=f(Math.sin(angle)),cosine=f(Math.cos(angle));
   point=project([sub(add(mul(mul(cosine,first),ux),center[0]),mul(mul(sine,second),uy)),add(add(mul(mul(cosine,first),uy),mul(mul(sine,second),ux)),center[1]),0]);
   if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))throw Error('Invalid ellipse terrain projection');point=point.map(f);
  }
  const separation=p=>add(mul(sub(point[0],p[0]),sub(point[0],p[0])),mul(sub(point[1],p[1]),sub(point[1],p[1])));
  if(i===count){while(points.length&&separation(points.at(-1))<f(.04))points.pop();points.push(point);}
  else if(!points.length||separation(points.at(-1))>=f(.04))points.push(point);
  angle=add(angle,step);
 }
 return points;
}
