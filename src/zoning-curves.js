// Native zoning geometry helpers: 00625580, 00625d10, 00625e90, 006251e0.
// These consume supplied cubics, not a replacement grid or frontage generator.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function curve(controls){
  if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite)))
    throw Error('Invalid native zoning cubic');
  return controls.map(p=>p.map(f));
}
function half(controls){
  const left=[[],[],[],[]],right=[[],[],[],[]];
  for(let axis=0;axis<3;axis++){
    const [a,b,c,d]=controls.map(p=>p[axis]);
    const ab=mul(add(b,a),.5),bc=mul(add(c,b),.5),cd=mul(add(d,c),.5);
    const abc=mul(add(bc,ab),.5),bcd=mul(add(cd,bc),.5),middle=mul(add(bcd,abc),.5);
    [a,ab,abc,middle].forEach((n,i)=>left[i][axis]=n);
    [middle,bcd,cd,d].forEach((n,i)=>right[i][axis]=n);
  }
  return [left,right];
}
function chord(a,b){
  const x=sub(a[0],b[0]),y=sub(a[1],b[1]),z=sub(a[2],b[2]);
  return f(Math.sqrt(add(add(mul(z,z),mul(y,y)),mul(x,x))));
}
function bounds(controls){
  const direct=chord(controls[0],controls[3]);
  const polygon=add(add(chord(controls[1],controls[2]),chord(controls[0],controls[1])),chord(controls[2],controls[3]));
  // Original return arithmetic is x87; the bound/error is stored as float.
  return {estimate:(polygon+direct)*.5,error:sub(polygon,direct)};
}
export function splitNativeZoningCurve(controls){return half(curve(controls));}
export function nativeZoningCurveBounds(controls){return bounds(curve(controls));}
// Preserve the arithmetic return before an enclosing native caller stores
// it as Float. 00611180 subtracts the old Float length before that store.
export function nativeZoningCurveLengthReturn(controls,tolerance=.001){
  if(!finite(tolerance)||f(tolerance)<=0)throw Error('Invalid native zoning curve tolerance');
  tolerance=f(tolerance);let visited=0;
  const length=(controls,depth)=>{
    if(++visited>65535||depth>32)throw Error('Native zoning curve refinement did not converge');
    const {estimate,error}=bounds(controls);
    if(!Number.isFinite(estimate)||!Number.isFinite(error))throw Error('Nonfinite native zoning curve length');
    if(error<=tolerance)return estimate;
    const [left,right]=half(controls);
    // The first recursive return is explicitly stored as float; the second
    // remains in the x87 return stack until added to that saved value.
    return f(length(right,depth+1))+length(left,depth+1);
  };
  return length(curve(controls),0);
}
export function nativeZoningCurveLength(controls,tolerance=.001){return f(nativeZoningCurveLengthReturn(controls,tolerance));}
export function offsetNativeZoningCurve(controls,distance){
  const source=curve(controls);
  if(!finite(distance))throw Error('Invalid native zoning curve offset');
  distance=f(distance);const out=source.map(p=>[...p]);
  const pairs=[[0,1],[0,2],[1,3],[2,3]];
  for(let i=0;i<4;i++){
    const [a,b]=pairs[i],x=sub(source[b][0],source[a][0]),y=sub(source[b][1],source[a][1]);
    const squared=add(mul(y,y),mul(x,x));
    if(!squared||!Number.isFinite(squared))return null;
    // Portable full-precision reciprocal square root. The native instruction
    // is approximate RSQRTSS: exact CPU-specific error is not reproduced.
    const scale=mul(f(1/f(Math.sqrt(squared))),distance);
    out[i][0]=add(source[i][0],mul(scale,y));out[i][1]=sub(source[i][1],mul(scale,x));
  }
  return out.every(p=>p.every(Number.isFinite))?out:null;
}
