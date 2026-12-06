// Original 008b7660: planar simplification, sequential 3D smoothing,
// then planar simplification again. Settings come from the selected road.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const square=x=>mul(x,x);
function simplify(points,tolerance){
 if(points.length<2)return points.map((_,i)=>i);
 const keep=new Set([0,points.length-1]),pending=[[0,points.length-1]],limit=square(tolerance);
 while(pending.length){
  const [start,end]=pending.pop();if(start+1>=end)continue;
  const a=points[start],b=points[end],dx=sub(b[0],a[0]),dy=sub(b[1],a[1]),length=add(square(dy),square(dx));
  let farthest=start,maximum=0;
  for(let i=start+1;i<end;i++){
   const p=points[i];let x=sub(p[0],a[0]),y=sub(p[1],a[1]);const dot=add(mul(y,dy),mul(x,dx));
   if(dot>0){const q=dot<length?[add(mul(dx,f(dot/length)),a[0]),add(mul(dy,f(dot/length)),a[1])]:b;x=sub(p[0],q[0]);y=sub(p[1],q[1]);}
   const distance=add(square(y),square(x));if(distance>maximum){maximum=distance;farthest=i;}
  }
  if(maximum<=limit)continue;
  if(farthest===start)farthest=Math.trunc((start+end)/2);
  keep.add(farthest);pending.push([farthest,end],[start,farthest]);
 }
 return [...keep].sort((a,b)=>a-b);
}
function smooth(points,ratio,relaxation){
 let changed=false;
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],p=points[i],b=points[i+1],v=p.map((n,j)=>sub(n,a[j])),chord=b.map((n,j)=>sub(n,a[j]));
  const dot=add(add(mul(v[0],chord[0]),mul(v[1],chord[1])),mul(v[2],chord[2]));
  let move;
  if(dot>0){
   const length=add(add(square(chord[0]),square(chord[1])),square(chord[2]));
   if(dot<length){
    const t=f(dot/length),nearest=chord.map((n,j)=>add(mul(n,t),a[j]));move=nearest.map((n,j)=>sub(n,p[j]));
    const distance=f(Math.sqrt(add(add(square(move[2]),square(move[1])),square(move[0])))),anchor=t>f(.5)?b:a;
    const delta=nearest.map((n,j)=>sub(n,anchor[j]));
    const cutoff=mul(f(Math.sqrt(add(add(square(delta[2]),square(delta[1])),square(delta[0])))),ratio);
    if(!(cutoff<distance))continue;
    const inverse=f(1/distance),amount=mul(sub(distance,cutoff),relaxation);
    move=move.map(n=>mul(mul(n,inverse),amount));
   }else{if(!(sub(dot,length)>f(.001)))continue;move=b.map((n,j)=>mul(sub(n,p[j]),relaxation));}
  }else{if(!(add(add(square(v[2]),square(v[1])),square(v[0]))>f(.001)))continue;move=a.map((n,j)=>mul(sub(n,p[j]),relaxation));}
  for(let j=0;j<3;j++)p[j]=add(p[j],move[j]);changed=true;
 }
 return changed;
}
export function nativeFreeformFit(input,settings){
 if(!Array.isArray(input)||input.length>1024||input.some(p=>!Array.isArray(p)||p.length!==3||p.some(n=>!Number.isFinite(n))))throw Error('Invalid freeform anchors');
 const {inputTolerance,outputTolerance,iterations,ratio,relaxation}=settings??{};
 if(![inputTolerance,outputTolerance,ratio,relaxation].every(n=>Number.isFinite(n)&&n>=0)||!Number.isInteger(iterations)||iterations<0||iterations>256)throw Error('Original freeform settings required');
 if(input.length<2)return {valid:false,points:[],initialIndices:[],smoothed:[],outputIndices:[]};
 const points=input.map(p=>p.map(f)),initialIndices=simplify(points,f(inputTolerance)),smoothed=initialIndices.map(i=>[...points[i]]);
 let changed=false;for(let i=0;i<iterations;i++){if(!smooth(smoothed,f(ratio),f(relaxation)))break;changed=true;}
 const outputIndices=changed?simplify(smoothed,f(outputTolerance)):smoothed.map((_,i)=>i);
 return {valid:true,points:outputIndices.map(i=>[...smoothed[i]]),initialIndices,smoothed,outputIndices};
}
// 007d3fe0 mode 0, for unattached, successfully terrain-projected anchors.
// Native junction attachment flags/query results remain outside this branch.
export function appendFreeformAnchor(points,input){
 if(!Array.isArray(input)||input.length!==3||input.some(n=>!Number.isFinite(n)))throw Error('Invalid freeform anchor');
 const p=input.map(f),last=points.at(-1);
 if(last&&add(square(sub(p[0],last[0])),square(sub(p[1],last[1])))<f(.04))return false;
 if(points.length>=2){
  const a=points.at(-2),dx=sub(p[0],a[0]),dy=sub(p[1],a[1]),dot=add(mul(sub(last[0],a[0]),dx),mul(sub(last[1],a[1]),dy)),length=add(square(dx),square(dy));
  const q=dot<=0?a:dot>=length?p:[add(mul(dx,f(dot/length)),a[0]),add(mul(dy,f(dot/length)),a[1])];
  // 0060a030 widens the final squared-distance calculation.
  if((last[1]-q[1])**2+(last[0]-q[0])**2<=f(.01))points.pop();
 }
 points.push(p);return true;
}
