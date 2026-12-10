import {sampleNativeRoadCurve} from './zoning-road-projection.js';
import {offsetNativeZoningCurve} from './zoning-curves.js';
import {nativePlanarCurveIntersections} from './curve-intersections.js';
import {nativeZoningSegmentIntersection} from './zoning-intersection.js';
// 00825570 corner search. Inputs are the original four-cubic arm slots, not
// arbitrary graph chords. Runtime vectors/constants and trailing storage are
// explicit until their producing node lifecycle has been reconstructed.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const validCurve=c=>Array.isArray(c)&&c.length===4&&c.every(vec);
const rounded=c=>c.map(p=>p.map(f));
export function nativeStraightRoadCurve(start,end){
  if(![start,end].every(vec))throw Error('Invalid native straight cubic endpoints');
  start=start.map(f);end=end.map(f);const step=end.map((n,i)=>mul(sub(n,start[i]),f(1/3)));
  return [start,start.map((n,i)=>add(n,step[i])),end.map((n,i)=>sub(n,step[i])),end];
}
export function nativeRoadCurveDerivative(controls,parameter){
  if(!validCurve(controls)||!finite(parameter))throw Error('Invalid native derivative inputs');
  const t=f(parameter),twice=mul(t,2),six=mul(twice,3),twelve=mul(twice,6),threeT2=mul(mul(t,t),3),nineT2=mul(threeT2,3);
  const weights=[sub(sub(six,3),threeT2),add(sub(3,twelve),nineT2),sub(six,nineT2),threeT2];
  return [0,1,2].map(axis=>{const v=controls.map((p,i)=>mul(f(p[axis]),weights[i]));return add(add(add(v[2],v[1]),v[3]),v[0]);});
}
export function nativeOffsetRoadCurvePoint(controls,parameter,distance){
  if(!finite(distance))throw Error('Invalid native curve point offset');
  const {point,derivative}=sampleNativeRoadCurve(controls,parameter),negativeX=f(-derivative[0]);
  const scale=div(1,f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(derivative[1],derivative[1])),f(1e-8))))),offset=f(distance);
  return {point:[add(mul(mul(scale,derivative[1]),offset),point[0]),add(point[1],mul(mul(scale,negativeX),offset)),add(point[2],mul(mul(scale,0),offset))],derivative};
}
// Source SSE nearest-integer trick followed by the explicit floor correction.
// Retain rounding before correction; Math.floor on a double is a different path.
function sourceFloor(q){const magic=q<0?-8388608:8388608,n=sub(add(q,magic),magic);return sub(n,sub(n,q)>0?1:0);}
function wrap(value,period){return sub(value,mul(sourceFloor(mul(value,div(1,period))),period));}
function angleDistance(a,b,halfTurn){const period=mul(halfTurn,2),delta=sub(b,a),q=add(div(delta,period),.5);return Math.abs(sub(delta,mul(sourceFloor(q),period)));}
function rotatedXY(angle,axis,reference){
  const theta=mul(angle,.5),s=f(Math.sin(theta)),w=f(Math.cos(theta)),[x,y,z]=axis.map(n=>mul(s,n));
  const z2=mul(z,z),xy=mul(y,x);
  return [add(mul(add(mul(add(mul(z,x),mul(w,y)),reference[2]),mul(sub(xy,mul(w,z)),reference[1])),2),mul(sub(1,mul(add(mul(y,y),z2),2)),reference[0])),
    add(mul(add(mul(sub(mul(z,y),mul(w,x)),reference[2]),mul(add(mul(w,z),xy),reference[0])),2),mul(sub(1,mul(add(mul(x,x),z2),2)),reference[1]))];
}
function fallbackLineIntersection(a,b,c,d){
  const rx=sub(b[0],a[0]),ry=sub(b[1],a[1]),sx=sub(d[0],c[0]),sy=sub(d[1],c[1]),wx=sub(a[0],c[0]),wy=sub(a[1],c[1]),det=sub(mul(sy,rx),mul(sx,ry));
  // 00823790 shares the collinear branch with 0051ed60, but its nonparallel
  // branch intersects infinite lines and divides directly before evaluation.
  if(Math.abs(det)<f(1/65536))return nativeZoningSegmentIntersection([a,b,c,d]);
  const t=div(sub(mul(wy,sx),mul(wx,sy)),det);
  return {kind:1,first:[add(a[0],mul(rx,t)),add(mul(ry,t),a[1])],second:null};
}
export function nativeJunctionCorners({center,angles,chains,widths},{angleConstants,emptyCurveRow,rotationAxis,referenceVector,trailingCurve,trailingCurvePresent,withLimits=true,repairKnownDefects=true}={}){
  const n=angles?.length;
  if(!vec(center)||!Number.isInteger(n)||n>4||!Array.isArray(angles)||!angles.every(finite)||!Array.isArray(chains)||chains.length!==n||chains.some(c=>!Array.isArray(c)||c.length!==4||!c.every(validCurve))||!Array.isArray(widths)||widths.length!==n||!widths.every(finite)||!Array.isArray(emptyCurveRow)||emptyCurveRow.length!==4||!emptyCurveRow.every(finite)||![rotationAxis,referenceVector].every(vec)||(trailingCurvePresent===undefined?!validCurve(trailingCurve):typeof trailingCurvePresent!=='boolean')||typeof withLimits!=='boolean'||typeof repairKnownDefects!=='boolean')throw Error('Invalid native junction corner inputs');
  if(!angleConstants||!['quarterTurn','halfTurn','fullTurn','anglePi','orientedFullTurn'].every(k=>finite(angleConstants[k])&&f(angleConstants[k])>0))throw Error('Missing native corner angle constants');
  center=center.map(f);angles=angles.map(f);widths=widths.map(f);chains=chains.map(c=>c.map(rounded));emptyCurveRow=emptyCurveRow.map(f);rotationAxis=rotationAxis.map(f);referenceVector=referenceVector.map(f);if(trailingCurvePresent===undefined)trailingCurve=rounded(trailingCurve);
  const c=Object.fromEntries(['quarterTurn','halfTurn','fullTurn','anglePi','orientedFullTurn'].map(k=>[k,f(angleConstants[k])])),points=[],limits=withLimits?widths.map(width=>({width,first:null,second:null})):null;
  const curveAt=(slot,piece)=>piece===4?(slot+1<n?chains[slot+1][0]:trailingCurve):chains[slot][piece];
  const empty=curve=>curve.every((p,i)=>p.every(v=>v===emptyCurveRow[i]));
  // Piece four only tests the next curve's presence; its geometry is the
  // constructed extension below. An owner may prove that predicate directly
  // when native trailing storage contains exception-state words, not a cubic.
  const emptyAt=(slot,piece)=>piece===4&&slot+1===n&&trailingCurvePresent!==undefined?!trailingCurvePresent:empty(curveAt(slot,piece));
  const store=(i,j,a,b)=>{if(limits){limits[i].first=a;limits[j].second=b;}};
  const extension=(slot,other)=>{
    const curve=chains[slot][0],start=curve[0],d=curve[1].map((v,i)=>mul(sub(v,start[i]),3)),scale=div(1,f(Math.sqrt(add(add(add(mul(d[2],d[2]),mul(d[1],d[1])),mul(d[0],d[0])),f(1e-8))))),distance=mul(widths[other],3);
    return nativeStraightRoadCurve(d.map((v,i)=>add(mul(f(-mul(scale,v)),distance),start[i])),start);
  };
  for(let i=0;i<n;i++){
    const j=(i+1)%n,extensions=[extension(i,j),extension(j,i)],bad=[{piece:0x7fffffff,t:f(3.4028234663852886e38)},{piece:0x7fffffff,t:f(3.4028234663852886e38)}],prepared=[new Map(),new Map()];let found=false;
    // A pair search reuses each side's unchanged offset. The source repeats
    // these copies/offsets inside its nested loop; caching preserves their
    // floats while bounding preparation to five curves per side per corner.
    const offsetFor=(side,piece,curve)=>{const cache=prepared[side];if(!cache.has(piece))cache.set(piece,offsetNativeZoningCurve(curve,mul(widths[side===0?i:j],side===0?-.5:.5)));return cache.get(piece);};
    for(let first=0;first<=4&&!found;first++){
      if(emptyAt(i,first))continue;
      for(let second=0;second<=4&&!found;second++){
        if(emptyAt(j,second))continue;
        const a=first===4?extensions[0]:chains[i][first],b=second===4?extensions[1]:chains[j][second],distance=mul(widths[i],-.5),left=offsetFor(0,first,a),right=offsetFor(1,second,b);
        // Empty virtual slots can produce a zero-length extension. Source
        // offset arithmetic becomes nonfinite; omit that pair and retain the
        // source fallback instead of submitting NaNs to the curve search.
        if(!left||!right)continue;
        if(first===0&&second===0&&angleDistance(angles[i],angles[j],c.halfTurn)>f(2.96705961227417)){
          points[i]=[mul(add(right[0][0],left[0][0]),.5),mul(add(left[0][1],right[0][1]),.5),center[2]];store(i,j,{parameter:0,piece:0,extension:0},{parameter:0,piece:0,extension:0});found=true;break;
        }
        const candidates=nativePlanarCurveIntersections(left,right,{...c,tolerance:f(.1),maxResults:3,repairKnownDefects}).map(hit=>{
          const value=nativeOffsetRoadCurvePoint(a,hit.a,distance),derivative=nativeRoadCurveDerivative(b,hit.b),cross=sub(mul(value.derivative[0],derivative[1]),mul(derivative[0],value.derivative[1]));
          if(cross>=f(-1/65536))return {...hit,point:value.point};
          for(const [which,piece,t] of [[0,first,hit.a],[1,second,hit.b]])if(piece<4&&(piece<bad[which].piece||(piece===bad[which].piece&&t<bad[which].t)))bad[which]={piece,t};
          return null;
        });
        for(const hit of candidates){
          if(!hit||(first<4&&(first>bad[0].piece||(first===bad[0].piece&&hit.a>bad[0].t)))||(second<4&&(second>bad[1].piece||(second===bad[1].piece&&hit.b>bad[1].t))))continue;
          const extensionLength=(curve,t,order)=>{const d=curve[3].map((v,k)=>sub(v,curve[0][k])),s=d.map(v=>mul(v,v)),sum=order===0?add(add(s[2],s[1]),s[0]):add(add(s[0],s[2]),s[1]);return mul(mul(f(Math.sqrt(sum)),sub(1,t)),-1);};
          points[i]=[hit.point[0],hit.point[1],center[2]];store(i,j,{parameter:hit.a,piece:first,extension:first===4?extensionLength(a,hit.a,0):0},{parameter:hit.b,piece:second,extension:second===4?extensionLength(b,hit.b,1):0});found=true;break;
        }
      }
    }
    if(!found){
      const normalAngles=[wrap(add(c.quarterTurn,angles[i]),c.fullTurn),wrap(sub(angles[j],c.quarterTurn),c.fullTurn)],sides=[];
      for(let side=0;side<2;side++){
        const slot=side===0?i:j,v=rotatedXY(normalAngles[side],rotationAxis,referenceVector),position=v.map((v,k)=>add(center[k],mul(mul(widths[slot],v),.5))),direction=rotatedXY(angles[slot],rotationAxis,referenceVector),end=direction.map((v,k)=>add(mul(v,50),position[k])),start=position.map((v,k)=>add(mul(sub(v,end[k]),10),v));sides.push({position,start,end});
      }
      const hit=fallbackLineIntersection(sides[0].start,sides[0].end,sides[1].start,sides[1].end),point=hit.kind===1?hit.first:sides[0].position.map((v,k)=>mul(add(v,sides[1].position[k]),.5));
      points[i]=[...point,center[2]];store(i,j,{parameter:-1,piece:0,extension:0},{parameter:-1,piece:0,extension:0});
    }
  }
  if(points.some(p=>!p.every(finite)))throw Error('Nonfinite native junction corners');
  return {points,limits};
}
