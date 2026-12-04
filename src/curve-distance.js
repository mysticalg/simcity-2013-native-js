import {nativeZoningCurveLength} from './zoning-curves.js';
// Installed 006244c0/006246a0 and 008b8720/008b8b90/008b90e0.
// Original frontage cursor uses eight cumulative distance samples per cubic.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function curve(controls){
  if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite)))throw Error('Invalid native distance cubic');
  return controls.map(p=>p.map(f));
}
function weights(t){
  t=f(t);const t2x3=mul(mul(t,t),3),sixT=mul(mul(t,2),3),nineT2=mul(t2x3,3);
  return [sub(sub(sixT,3),t2x3),add(sub(3,mul(mul(t,2),6)),nineT2),sub(sixT,nineT2),t2x3];
}
function weighted(controls,weights,xOrder=[2,1,3,0]){
  return [0,1,2].map(axis=>{
    const terms=controls.map((p,i)=>mul(p[axis],weights[i])),order=axis===0?xOrder:[2,1,3,0];
    return add(add(add(terms[order[0]],terms[order[1]]),terms[order[2]]),terms[order[3]]);
  });
}
function derivative(controls,t){return weighted(controls,weights(t));}
function curvature(controls,t){
  t=f(t);const sixT=mul(t,6);
  const a=weighted(controls,weights(t),[1,2,3,0]);
  const b=weighted(controls,[sub(6,sixT),sub(mul(sixT,3),12),sub(6,mul(sixT,3)),sixT],[1,2,3,0]);
  const x=sub(mul(a[1],b[2]),mul(a[2],b[1])),y=sub(mul(a[2],b[0]),mul(b[2],a[0])),z=sub(mul(b[1],a[0]),mul(a[1],b[0]));
  const speed=f(Math.sqrt(add(add(mul(a[1],a[1]),mul(a[2],a[2])),mul(a[0],a[0]))));
  // Cross-product magnitude and final division use the original x87 return
  // arithmetic; the caller then stores one float.
  return f(Math.sqrt((z*z+y*y)+x*x)/(speed*speed*speed));
}
export function nativeDistanceCurveSample(controls,t){
  controls=curve(controls);if(!finite(t))throw Error('Invalid native distance parameter');
  return {derivative:derivative(controls,t),curvature:curvature(controls,t)};
}
export function nativeCurveArcSamples(controls,{length=0,offset=0}={}){
  controls=curve(controls);
  if(!finite(length)||length<0||!finite(offset))throw Error('Invalid native arc sample bounds');
  length=f(length);offset=f(offset);
  if(length===0)length=nativeZoningCurveLength(controls);
  let previousSpeed=0,previousCurvature=0,integral=0;
  const distances=[],curvatures=[];
  for(let i=0;i<=8;i++){
    const t=f(i/8),d=derivative(controls,t);
    const speed=f(Math.sqrt(add(add(mul(d[0],d[0]),mul(d[1],d[1])),mul(d[2],d[2]))));
    const k=curvature(controls,t);
    if(!Number.isFinite(speed)||!Number.isFinite(k))return null;
    if(i){
      const area=mul(add(speed,previousSpeed),.5);
      integral=add(area,integral);distances.push(integral);
      curvatures.push(previousCurvature>k?previousCurvature:k);
    }
    previousSpeed=speed;previousCurvature=k;
  }
  if(!integral)return null;
  const scale=f(length/integral);
  return {distances:distances.map(n=>add(mul(n,scale),offset)),curvatures};
}
function table(distances){
  if(!Array.isArray(distances)||!distances.length||distances.length%8||!distances.every(finite)||distances.some((n,i)=>n<0||(i&&n<distances[i-1])))throw Error('Invalid native cumulative distance table');
  return distances;
}
function parameterDistance(distances,piece,parameter){
  if(!Number.isInteger(piece)||piece<0||piece>=distances.length/8||!finite(parameter))throw Error('Invalid native curve marker');
  const scaled=mul(f(parameter),8),bin=Math.max(0,Math.min(7,Math.floor(scaled))),index=piece*8+bin;
  if(!Number.isFinite(scaled))throw Error('Native curve parameter overflow');
  const previous=index?f(distances[index-1]):0;
  // Original interpolation is in x87 until this caller-visible float store.
  return previous+(scaled-bin)*(f(distances[index])-previous);
}
function distanceParameter(distances,distance){
  if(!finite(distance))throw Error('Invalid native arc distance');distance=f(distance);
  let first=0,count=distances.length;
  while(count){const step=count>>>1,mid=first+step;if(distance>f(distances[mid])){first=mid+1;count-=step+1;}else count=step;}
  if(first===distances.length)return {piece:distances.length/8-1,parameter:1,bin:7};
  const previous=first?f(distances[first-1]):0,span=sub(f(distances[first]),previous);
  if(!span)return null;
  const bin=first&7;
  return {piece:first>>>3,parameter:add(mul(f(sub(distance,previous)/span),.125),mul(bin,.125)),bin};
}
export function nativeArcParameterDistance(distances,piece,parameter){
  return f(parameterDistance(table(distances),piece,parameter));
}
export function nativeArcDistanceParameter(distances,distance){
  return distanceParameter(table(distances),distance);
}
// Validate/copy once per road, rather than rescan every cubic for each frontage
// step. Lookups retain the native lower-bound O(log(samples)) search.
export function createNativeArcLookup(distances){
  const samples=table(distances).map(f);
  return Object.freeze({
    distance:(piece,parameter)=>f(parameterDistance(samples,piece,parameter)),
    marker:distance=>distanceParameter(samples,distance),
    // 00868a20 stores the first distance as float but retains the second x87
    // return until subtraction. The driver stores a float copy for its tail test.
    difference:(start,end)=>parameterDistance(samples,end.piece,end.parameter)-f(parameterDistance(samples,start.piece,start.parameter))
  });
}
