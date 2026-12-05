import {nativeCubicRoots} from './curve-polynomial.js';
import {splitNativeZoningCurve} from './zoning-curves.js';
// 00627e70 / 00627530 planar cubic intersections and their helpers. Z is
// cleared by the original planar entry point; layer/bridge checks are external.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
function curve(c){if(!Array.isArray(c)||c.length!==4||c.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite)))throw Error('Invalid native intersection cubic');return c.map(p=>[f(p[0]),f(p[1]),0]);}
function power(v){const [a,b,c,d]=v;return [a,sub(mul(b,3),mul(a,3)),add(sub(mul(a,3),mul(b,6)),mul(c,3)),add(sub(sub(mul(b,3),a),mul(c,3)),d)];}
function evaluate([d,c,b,a],t){return add(mul(add(mul(add(mul(a,t),b),t),c),t),d);}
export function nativeCurveAxisBounds(values,{repairKnownDefects=true}={}){
  if(!Array.isArray(values)||values.length!==4||!values.every(finite)||typeof repairKnownDefects!=='boolean')throw Error('Invalid native curve bound inputs');
  values=values.map(f);let minimum=Math.min(values[0],values[3]),maximum=Math.max(values[0],values[3]);
  const coefficients=power(values),[,c,b,a]=coefficients,disc=sub(mul(b,b),mul(c,mul(a,3)));
  const include=t=>{if(t>=0&&t<1){const n=evaluate(coefficients,t);if(n<minimum)minimum=n;else if(n>maximum)maximum=n;}};
  if(repairKnownDefects&&a===0){if(b!==0)include(div(f(-c),mul(b,2)));}
  else if(disc>=0){const inv=div(1,mul(a,3)),spread=mul(f(Math.sqrt(disc)),inv),center=f(-mul(b,inv));include(add(spread,center));include(sub(center,spread));}
  if(![minimum,maximum].every(finite))throw Error('Nonfinite native curve bounds');return [minimum,maximum];
}
export function nativeCurveIsFlat(controls,tolerance){
  controls=curve(controls);if(!finite(tolerance)||f(tolerance)<=0)throw Error('Invalid native curve flatness tolerance');
  const expected=[[],[]];
  for(let axis=0;axis<3;axis++){const step=mul(sub(controls[3][axis],controls[0][axis]),f(1/3));expected[0][axis]=add(controls[0][axis],step);expected[1][axis]=add(expected[0][axis],step);}
  const squared=expected.map((p,i)=>{const d=controls[i+1].map((n,axis)=>sub(n,p[axis]));return add(add(mul(d[2],d[2]),mul(d[1],d[1])),mul(d[0],d[0]));});
  return mul(f(tolerance),f(tolerance))>add(squared[1],squared[0]);
}
export function nativeDirectedSegmentCurveIntersections(start,direction,controls,options={}){
  controls=curve(controls);
  if(![start,direction].every(p=>Array.isArray(p)&&p.length===3&&p.every(finite)))throw Error('Invalid native curve segment');
  start=start.map(f);direction=direction.map(f);const dx=direction[0],dy=direction[1];
  const x=power(controls.map(p=>p[0])),y=power(controls.map(p=>p[1]));
  const coefficients=[add(sub(mul(dx,start[1]),mul(dy,start[0])),sub(mul(dy,x[0]),mul(dx,y[0]))),...Array.from({length:3},(_,i)=>sub(mul(dy,x[i+1]),mul(dx,y[i+1])))];
  const roots=nativeCubicRoots(coefficients,options),result=[];
  for(const t of roots){
    if(!(t>=0&&t<=1))continue;
    let lineT=0;const t2=mul(t,t),axis=Math.abs(dx)>Math.abs(dy)?0:1,delta=axis===0?dx:dy,p=axis===0?x:y;
    if(delta!==0){
      // 00626e50 evaluates the power form in t^3,t^2,t order, not Horner.
      const n=add(add(add(mul(mul(t2,t),p[3]),mul(p[2],t2)),mul(p[1],t)),p[0]);lineT=div(sub(n,start[axis]),delta);
      if(lineT<0&&lineT>f(-.0001))lineT=0;
      else if(lineT>1&&lineT<f(1.0001))lineT=1;
    }
    result.push({lineT,curveT:t});
  }
  return result;
}
export function nativeSegmentCurveIntersections(start,end,controls,options={}){
  if(![start,end].every(p=>Array.isArray(p)&&p.length===3&&p.every(finite)))throw Error('Invalid native curve segment');
  start=start.map(f);end=end.map(f);return nativeDirectedSegmentCurveIntersections(start,end.map((n,axis)=>sub(n,start[axis])),controls,options).filter(hit=>hit.lineT>=0&&hit.lineT<=1);
}
export function nativePlanarCurveIntersections(a,b,{tolerance=.1,maxResults=3,workLimit=1000000,...options}={}){
  a=curve(a);b=curve(b);
  if(!finite(tolerance)||f(tolerance)<=0||!Number.isInteger(maxResults)||maxResults<0||maxResults>1024||!Number.isInteger(workLimit)||workLimit<1)throw Error('Invalid native curve intersection options');
  if(!maxResults)return [];
  tolerance=f(tolerance);const stack=[[{controls:a,start:0,end:1},{controls:b,start:0,end:1}]],result=[];let work=0;
  const bounds=row=>[0,1].map(axis=>nativeCurveAxisBounds(row.controls.map(p=>p[axis]),options));
  const split=row=>{const [left,right]=splitNativeZoningCurve(row.controls),middle=mul(add(row.start,row.end),.5);return [{controls:left,start:row.start,end:middle},{controls:right,start:middle,end:row.end}];};
  const remap=(row,t)=>add(mul(sub(row.end,row.start),t),row.start);
  while(stack.length&&result.length<maxResults){
    if(++work>workLimit)throw Error('Native curve intersection work did not converge');
    const [A,B]=stack.pop(),flatA=nativeCurveIsFlat(A.controls,tolerance),flatB=!flatA&&nativeCurveIsFlat(B.controls,tolerance);
    if(flatA||flatB){
      const line=flatA?A:B,other=flatA?B:A;
      for(const hit of nativeSegmentCurveIntersections(line.controls[0],line.controls[3],other.controls,options)){
        result.push({a:remap(A,flatA?hit.lineT:hit.curveT),b:remap(B,flatA?hit.curveT:hit.lineT)});if(result.length===maxResults)break;
      }
      continue;
    }
    const ba=bounds(A),bb=bounds(B);if(ba.some((r,i)=>bb[i][0]>r[1]||r[0]>bb[i][1]))continue;
    const size=box=>Math.max(...box.map(([lo,hi])=>sub(hi,lo))),largeA=size(ba)>tolerance,largeB=size(bb)>tolerance;
    if(!largeA&&!largeB){result.push({a:mul(add(A.start,A.end),.5),b:mul(add(B.start,B.end),.5)});continue;}
    if(largeA){const [left,right]=split(A);if(largeB){const [bottom,top]=split(B);stack.push([right,top],[left,top],[right,bottom],[left,bottom]);}else stack.push([right,B],[left,B]);}
    else{const [left,right]=split(B);stack.push([A,right],[A,left]);}
  }
  return result;
}
