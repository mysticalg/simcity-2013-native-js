import {nativeCurveArcSamples,createNativeArcLookup} from './curve-distance.js';
import {nativeZoningCurveLength} from './zoning-curves.js';
import {sampleNativeRoadCurve} from './zoning-road-projection.js';

// 006f40d0 and its 0086aa50/0086ac90/0086ad50 frontage walker. Inputs are
// already collected road-edge cubics, not centerlines or building footprints.
// Persistent allocation, clipping/merging and road-to-edge collection are separate.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const EPS=f(1/65536),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function before(a,b){return a.piece<b.piece||(a.piece===b.piece&&sub(b.parameter,a.parameter)>EPS);}
function inside(point,bounds){return point.every((n,i)=>n>=bounds[i]&&n<=bounds[i+3]);}
export function nativeZoningFrontage(curves,{bounds,stride=8,depth=128,side=1,start={piece:0,parameter:0},end={piece:curves?.length-1,parameter:1},distance=0,startFraction=0,rangeTotal=null,arcDistances=null}={}){
  if(!Array.isArray(curves)||!curves.length||curves.length>1024)throw Error('Invalid native frontage curve chain');
  if(!Array.isArray(bounds)||bounds.length!==6||!bounds.every(finite)||bounds.some((n,i)=>i<3&&n>bounds[i+3]))throw Error('Invalid native frontage bounds');
  if(![stride,depth,side,distance,startFraction].every(finite)||f(stride)<=0||depth<0||(rangeTotal!==null&&(!finite(rangeTotal)||f(rangeTotal)<=0)))throw Error('Invalid native frontage dimensions or metadata');
  for(const marker of [start,end])if(!marker||!Number.isInteger(marker.piece)||marker.piece<0||marker.piece>=curves.length||!finite(marker.parameter))throw Error('Invalid native frontage marker');
  stride=f(stride);depth=f(depth);side=f(side);distance=f(distance);startFraction=f(startFraction);bounds=bounds.map(f);
  start={piece:start.piece,parameter:f(start.parameter)};end={piece:end.piece,parameter:f(end.parameter)};
  let samples;
  if(arcDistances!==null){
    if(!Array.isArray(arcDistances)||arcDistances.length!==curves.length*8||curves.some(c=>!Array.isArray(c)||c.length!==4||c.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))))throw Error('Invalid prepared native frontage distance chain');
    samples=arcDistances;
  }else{
    samples=[];let prefix=0;
    for(const controls of curves){
      const length=nativeZoningCurveLength(controls);
      const arc=nativeCurveArcSamples(controls,{length,offset:prefix});
      if(!arc)throw Error('Degenerate native frontage distance curve');
      samples.push(...arc.distances);prefix=add(prefix,length);
    }
  }
  const lookup=createNativeArcLookup(samples),total=f(samples.at(-1)),halfStride=mul(stride,.5);
  if(!total||!Number.isFinite(total))throw Error('Invalid native frontage total distance');
  // The original cursor total and caller metadata +18 are separate fields.
  // Callers collecting a road edge must supply its range normalization total.
  const rangeLength=rangeTotal===null?total:f(rangeTotal);
  let cursorDistance=0,marker,steps=0;
  const budget=()=>{if(++steps>65535)throw Error('Native frontage walk did not converge');};
  const refresh=()=>{
    marker=lookup.marker(cursorDistance);
    if(!marker)throw Error('Degenerate native frontage distance lookup');
    marker={piece:marker.piece,parameter:Math.max(0,Math.min(1,marker.parameter))};
  };
  const set=marker=>{cursorDistance=lookup.distance(marker.piece,Math.max(0,Math.min(1,marker.parameter)));refresh();};
  const advance=()=>{
    const next=add(stride,cursorDistance);
    if(next>total){cursorDistance=total;distance=total;}
    else{cursorDistance=next;distance=add(distance,stride);}
    refresh();
  };
  const sample=()=>sampleNativeRoadCurve(curves[marker.piece],marker.parameter);
  // 00868d10 skips out-of-world starts in full stride increments, updating
  // the supplied range metadata before each advance. It never clips a quad.
  set(start);
  while(true){
    budget();const {point}=sample(),inBounds=inside(point,bounds);
    if(inBounds)break;
    startFraction=f(distance/rangeLength);advance();
    if(!(cursorDistance<total)||!beforeOrEqualEnd(marker,end))break;
  }
  function points(){
    const {point,derivative:d}=sample();
    const length=f(Math.sqrt(add(mul(d[1],d[1]),mul(d[0],d[0])))),reciprocal=f(1/length);
    const dx=mul(d[0],reciprocal),dy=mul(d[1],reciprocal);
    // Canonical Z-up vector supplied to the reference harness. Native code
    // discards tangent Z for the lateral vector and forward-progress dot.
    const back=[add(point[0],mul(mul(side,dy),depth)),add(point[1],mul(mul(side,f(-dx)),depth)),point[2]];
    return {front:point,back,derivative:[d[0],d[1],0]};
  }
  let previous=points();const records=[];
  while(cursorDistance<total&&before(marker,end)){
    budget();const remaining=lookup.difference(marker,end),previousCursorDistance=cursorDistance;
    if(remaining<stride||sub(f(remaining),stride)<halfStride){set(end);distance=cursorDistance;}
    else advance();
    if(cursorDistance===previousCursorDistance&&before(marker,end))throw Error('Native frontage walk did not converge');
    // 00868840 rejects a marker strictly beyond the requested end, with the
    // original comparison epsilon. Equality remains a valid final parcel.
    if(before(end,marker))continue;
    const current=points(),delta=current.front.map((n,i)=>sub(n,previous.front[i]));
    const d=current.derivative;
    const dot=add(add(mul(delta[2],d[2]),mul(delta[1],d[1])),mul(delta[0],d[0]));
    const squared=add(add(mul(delta[2],delta[2]),mul(delta[1],delta[1])),mul(delta[0],delta[0]));
    if(!inside(current.front,bounds)||!(dot>f(.1))||!(squared>=.25))continue;
    const vertices=[current.front,previous.front,current.back,previous.back];
    if(vertices.some(p=>!p.every(Number.isFinite)))throw Error('Nonfinite native frontage geometry');
    records.push({points:vertices,distance,startFraction});previous=current;
    startFraction=f(distance/rangeLength);
  }
  return {records,distance,startFraction,cursorDistance,marker};
}
function beforeOrEqualEnd(marker,end){return marker.piece<end.piece||(marker.piece===end.piece&&sub(end.parameter,marker.parameter)>=0);}
