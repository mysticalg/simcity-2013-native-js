import {nativeZoningSegmentIntersection} from './zoning-intersection.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);

// Complete default-angle request branch of 007de5c0. The supplied period is
// the captured runtime value at 00e074fc, not a replacement Math.PI constant.
export function nativeCircularRoadArc(start,tangent,end,period){
 if(![start,tangent,end].every(vector)||!finite(period)||period<=0)throw Error('Original circular road vectors and runtime angle period required');
 [start,tangent,end]=[start,tangent,end].map(p=>p.map(f));period=f(period);
 const dx=sub(end[0],start[0]),dy=sub(end[1],start[1]);
 if(add(mul(dy,dy),mul(dx,dx))<16)return null;
 const inverse=f(1/f(Math.sqrt(add(add(mul(f(-tangent[1]),f(-tangent[1])),mul(tangent[0],tangent[0])),f(1e-8)))));
 const tx=mul(inverse,tangent[0]),negativeY=mul(inverse,f(-tangent[1]));
 const mid=[mul(add(end[0],start[0]),.5),mul(add(end[1],start[1]),.5)];
 const chordInverse=f(1/f(Math.sqrt(add(add(mul(dx,dx),mul(dy,dy)),f(1e-8))))),cx=mul(chordInverse,dx),cy=mul(chordInverse,dy);
 const normal=[negativeY,tx],perpendicular=[f(-cy),cx];
 const line=(point,direction,sign)=>point.map((n,i)=>sign===1?add(mul(direction[i],2000),n):sub(n,mul(direction[i],2000)));
 const hit=nativeZoningSegmentIntersection([line(start.slice(0,2),normal,1),line(start.slice(0,2),normal,-1),line(mid,perpendicular,1),line(mid,perpendicular,-1)]);
 if(hit.kind!==1)return null;
 const center=hit.first,x=sub(start[0],center[0]),y=sub(start[1],center[1]);
 const radius=f(Math.sqrt(add(mul(x,x),mul(y,y))));
 if(radius<4||radius>100000000)return null;
 // 007c30c0 retains its Float angle before subtracting floor(angle/period).
 const angleAt=(x,y)=>{const raw=Math.atan2(y,x);return f(f(raw)-Math.floor(raw/period)*period);};
 const angle=angleAt(x,y),finish=angleAt(sub(end[0],center[0]),sub(end[1],center[1]));
 let span=sub(finish,angle);
 if(add(mul(cx,negativeY),mul(cy,tx))<0){if(span>0)span=sub(span,period);}
 else if(span<0)span=add(span,period);
 if(span>=period)span=sub(span,mul(Math.floor(f(span/period)),period));
 else if(span<=f(-period))span=add(mul(Math.floor(mul(f(-1/period),span)),period),span);
 let step=mul(f(Math.acos(sub(1,f(.25/radius)))),2);
 if(!(step>0))throw Error('Original circular road sampling exceeds finite Float range');
 const magnitude=Math.abs(span);let count=Math.floor(f(magnitude/step));
 if(mul(f(count),step)<sub(magnitude,f(.001)))count++;
 if(count>100000)throw Error('Original circular road exceeds browser sampling budget');
 if(span<0)step=f(-step);
 return {center,radius,angle,start,end,count,step};
}

// 007dc720 sampling and 0084e980 append in the wholly-in-bounds branch.
// Consumers reject a shape crossing their bounds before construction.
export function nativeCircularRoadSamples(request,project){
 if(!request||!Array.isArray(request.center)||request.center.length!==2||!request.center.every(finite)||
    ![request.radius,request.angle,request.step].every(finite)||!vector(request.start)||!vector(request.end)||
    !Number.isInteger(request.count)||request.count<0||request.count>100000||typeof project!=='function')throw Error('Original circular road sampling request and terrain provider required');
 const points=[];let angle=f(request.angle);
 for(let i=0;i<=request.count;i++){
  let point;
  if(i===0)point=[...request.start];
  else if(i===request.count)point=[...request.end];
  else{point=project([add(mul(f(Math.cos(angle)),request.radius),request.center[0]),add(mul(f(Math.sin(angle)),request.radius),request.center[1]),0]);if(!vector(point))throw Error('Original road terrain provider returned invalid position');point=point.map(f);}
  const separation=last=>{const x=sub(point[0],last[0]),y=sub(point[1],last[1]);return add(mul(x,x),mul(y,y));};
  if(i===request.count){while(points.length&&separation(points.at(-1))<f(.04))points.pop();points.push(point);}
  else if(!points.length||separation(points.at(-1))>=f(.04))points.push(point);
  angle=add(angle,request.step);
 }
 return points;
}
