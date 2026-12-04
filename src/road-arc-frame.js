import {nativeZoningSegmentIntersection} from './zoning-intersection.js';
// 007dc960 through the acos boundary. Sampling, clipping, terrain projection
// and path creation remain downstream; no replacement arc is generated here.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export function nativeRoadArcFrame(start,tangent,end){
 const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
 if(!vector(start)||!vector(tangent)||!vector(end))throw Error('Invalid original road arc inputs');
 start=start.map(f);end=end.map(f);tangent=tangent.map(f);
 const dx=sub(end[0],start[0]),dy=sub(end[1],start[1]);if(add(mul(dy,dy),mul(dx,dx))<16)return null;
 const inverse=f(1/f(Math.sqrt(add(add(mul(tangent[0],tangent[0]),mul(tangent[1],tangent[1])),f(1e-8))))),tx=mul(tangent[0],inverse),ty=mul(tangent[1],inverse),rawNormalX=f(-tangent[1]);
 const perpendicularInverse=f(1/f(Math.sqrt(add(add(mul(rawNormalX,rawNormalX),mul(tangent[0],tangent[0])),f(1e-8))))),nx=mul(rawNormalX,perpendicularInverse),ny=mul(tangent[0],perpendicularInverse);
 const a=[add(mul(nx,2000),start[0]),add(mul(ny,2000),start[1])],b=[sub(start[0],mul(nx,2000)),sub(start[1],mul(ny,2000))],c=[add(mul(tx,2000),end[0]),add(mul(ty,2000),end[1])],d=[sub(end[0],mul(tx,2000)),sub(end[1],mul(ty,2000))];
 const hit=nativeZoningSegmentIntersection([a,b,c,d]);if(hit.kind!==1)return null;
 const center=hit.first,distance=p=>{const x=sub(p[0],center[0]),y=sub(p[1],center[1]);return f(Math.sqrt(add(mul(x,x),mul(y,y))));},first=distance(start),second=distance(end);
 if(first<4||first>100000000||second<4||second>100000000)return null;
 return {center,radii:[first,second],cosineLimit:sub(1,f(2/Math.max(first,second)))};
}
