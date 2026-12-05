import{nativeSegmentCurveIntersections}from'./curve-intersections.js';
import{nativeDrawingCurvePoint}from'./road-drawing-shapes.js';
import{nativeGraphPathCurve}from'./graph-construction.js';
import{nativeGraphConnectedPaths}from'./graph-path-ring.js';
import{nativeGraphNearestCurve}from'./graph-nearest-curve.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,MAX=f(3.4028234663852886e38),axes=Object.freeze([Object.freeze([1,0,0]),Object.freeze([0,1,0])]);
function pair(graph,point,negativeStops){
 if(!graph||!Array.isArray(graph.nodeFirstEncoded)||!Array.isArray(graph.paths)||!integer(point,0,graph.nodeFirstEncoded.length-1))throw Error('Original point-ring predicate state required');const first=graph.nodeFirstEncoded[point];if(!integer(first,-0x80000000,0x7fffffff))throw Error('Original first endpoint word required');if(first===-1||(negativeStops&&first<0))return null;
 const read=encoded=>{if(!integer(encoded,0,graph.paths.length*2-1))throw Error('Original predicate endpoint identity required');const path=graph.paths[encoded>>>1];if(!Array.isArray(path?.ringNext)||path.ringNext.length!==2||!integer(path.nodeRecord,-0x80000000,0x7fffffff))throw Error('Original predicate path record required');return path;},a=read(first),next=a.ringNext[first&1];if(next===first)return null;const b=read(next);return b.ringNext[next&1]===first&&b.nodeRecord===a.nodeRecord;
}
// Complete 0060a1a0: exactly two encoded endpoints with one metadata ID.
export function nativeGraphPointIsContinuation(graph,point){return pair(graph,point,false)===true;}
// Complete 0060a220. Its native Boolean is the low return byte; unrelated
// high EAX bits are not identities. Negative first words return false.
export function nativeGraphPointIsJunction(graph,point){return pair(graph,point,true)===false;}
// Complete 0051ec40. This helper consumes XY only, including its zero-length
// early return. It supplies a chord parameter, not a closest cubic point.
export function nativePlanarLineParameter(point,start,end){
 const xy=p=>Array.isArray(p)&&p.length>=2&&finite(p[0])&&finite(p[1]);if(![point,start,end].every(xy))throw Error('Original planar line inputs required');const x=sub(f(end[0]),f(start[0])),y=sub(f(end[1]),f(start[1])),projection=add(mul(sub(f(point[0]),f(start[0])),x),mul(sub(f(point[1]),f(start[1])),y));if(projection<=0)return 0;const length=add(mul(x,x),mul(y,y));if(length<=projection)return 1;const result=f(projection/length);if(!finite(result))throw Error('Original planar line produced nonfinite parameter');return result;
}
// Complete 00847990. Its lazy original static initializer establishes these
// two literal axes. Only the first returned intersection on each axis is
// sampled, in source order. Height admission belongs to the caller.
export function nativeRoadPlanarProjection(point,controls,radius,options={}){
 const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);if(!vector(point)||!Array.isArray(controls)||controls.length!==4||!controls.every(vector)||!finite(radius))throw Error('Original road planar projection inputs required');const p=point.map(f),r=f(radius),square=mul(r,r);if(!finite(square)||square>=MAX)throw Error('Original projection radius exceeds defined-output browser guard');let best=MAX,parameter=null;
 for(const axis of axes){const start=p.map((n,i)=>sub(n,mul(axis[i],r))),end=p.map((n,i)=>add(n,mul(axis[i],r))),hits=nativeSegmentCurveIntersections(start,end,controls,options);if(!hits.length)continue;const t=hits[0].curveT,value=nativeDrawingCurvePoint(controls,t),x=sub(p[0],value[0]),y=sub(p[1],value[1]),distance=add(mul(y,y),mul(x,x));if(distance<best){best=distance;parameter=t;}}
 return best<=square?parameter:null;
}
const word=n=>integer(n,0,0xffffffff),EPS=f(1e-8),HALF=.5,CROSS=f(.035),LOW_DOT=f(-.996),HIGH_DOT=f(.996);
function positionAt(graph,node){const value=graph?.nodePositions?.[node];if(!integer(node,0,(graph?.nodePositions?.length??0)-1)||!Array.isArray(value)||value.length!==3||!value.every(finite))throw Error('Original road point position required');return value.map(f);}
function tangentAt(graph,path,side){const index=path?.tangents?.[side],value=graph?.tangents?.[index];if(!integer(index,0,(graph?.tangentCount??0)-1)||!Array.isArray(value)||value.length!==3||!value.every(finite))throw Error('Original road endpoint tangent required');return value.map(f);}
function kindAt(graph,path){const record=path?.nodeRecord,kind=graph?.nodeKinds?.[record];if(!integer(record,0,(graph?.nodeKinds?.length??0)-1)||!word(kind))throw Error('Original road metadata kind required');return kind;}
function registryFor(providers){if(typeof providers?.getDefinitions!=='function')throw Error('Original road definition registry provider required');const registry=providers.getDefinitions();if(typeof registry?.get!=='function')throw Error('Original road definition registry required');return registry;}
// 00432180 -> 00428c20 consumes type-32 Key values and compares their
// first word only. A missing/null container or a different type is absent;
// an array-valued Key uses its first entry, as the original getter does.
function keyIdentity(definition){if(!definition||!Object.hasOwn(definition,'properties'))throw Error('Original road definition properties required');if(definition.properties===null)return null;if(typeof definition.properties?.get!=='function')throw Error('Original road property container required');const value=definition.properties.get(0x0ea241ea);if(value===null)return null;if(!integer(value?.type,0,0xffff))throw Error('Original typed road property required');if(value.type!==32)return null;if(!integer(value.flags,0,0xffff))throw Error('Original road property flags required');const key=value.flags&0x30?value.value?.[0]:value.value;if(!Array.isArray(key)||key.length!==3||!key.every(word))throw Error('Original road Key value required');return key[0];}
function normalize(vector){const [x,y,z]=vector,length=add(add(add(mul(x,x),mul(y,y)),mul(z,z)),EPS),inverse=f(1/f(Math.sqrt(length)));return vector.map(n=>mul(n,inverse));}
function planarInverse(tangent){return f(1/f(Math.sqrt(add(add(mul(tangent[1],tangent[1]),mul(tangent[0],tangent[0])),EPS))));}
// Complete 0084a2d0. Definition/property interfaces remain explicit; no
// native runtime kind registration order or missing property is invented.
export function nativeRoadPointNeedsJunctionSnap(graph,node,providers){
 if(!nativeGraphPointIsJunction(graph,node))return false;const incident=nativeGraphConnectedPaths(graph,node,4);if(incident.count>2)return true;if(incident.count!==2||incident.encoded.length!==2)throw Error('Original two-arm junction state required');const [a,b]=incident.encoded.map(encoded=>graph.paths[encoded>>>1]),registry=registryFor(providers),first=registry.get(kindAt(graph,a)),second=registry.get(kindAt(graph,b)),keyA=keyIdentity(first);if(keyA===null)return true;const keyB=keyIdentity(second);if(keyB===null||keyA!==keyB)return true;
 const outward=(path,encoded)=>{const tangent=tangentAt(graph,path,path.nodes[0]===node?0:1);return normalize([encoded&1?f(-tangent[0]):tangent[0],encoded&1?f(-tangent[1]):tangent[1],0]);},x=outward(a,incident.encoded[0]),y=outward(b,incident.encoded[1]),dot=add(add(mul(y[1],x[1]),mul(y[0],x[0])),mul(x[2],y[2]));return LOW_DOT<dot&&dot<HIGH_DOT;
}
// Complete arithmetic of 0084a540. The source 006d0550 junction-position
// producer is mandatory, not replaced by a guessed width or node position.
export function nativeRoadJunctionClearance(graph,node,pathId,providers){
 const path=graph?.paths?.[pathId],origin=positionAt(graph,node);if(!integer(pathId,0,(graph?.paths?.length??0)-1)||!Array.isArray(path?.nodes)||!path.nodes.includes(node))throw Error('Original junction-clearance path required');if(typeof providers?.getWorld!=='function')throw Error('Original road world provider required');const world=providers.getWorld();if(typeof world?.junctionPoint!=='function')throw Error('Original junction-position producer required');const point=world.junctionPoint(graph,node,pathId);if(!Array.isArray(point)||point.length!==3||!point.every(finite))throw Error('Original junction position required');const tangent=tangentAt(graph,path,path.nodes[0]===node?0:1),inverse=planarInverse(tangent),a=mul(mul(sub(f(point[1]),origin[1]),inverse),tangent[1]),b=mul(mul(inverse,tangent[0]),sub(f(point[0]),origin[0]));return add(f(Math.abs(add(a,b))),3);
}
function planarSquared(a,b){const x=sub(a[0],b[0]),y=sub(a[1],b[1]);return add(mul(x,x),mul(y,y));}
// Complete 00824580 selection control. Settings retain their consumed raw
// offsets; producer/default semantics are separate. Optional outputs become
// one result object, preserving the source parameter even after node snaps.
export function nativeRoadProjectEndpoint(graph,point,settings,options={}){
 if(!Array.isArray(point)||point.length!==3||!point.every(finite)||!settings||!['distance0','radius8','square12','radius16','height20'].every(key=>finite(settings[key]))||!['flag4','flag5'].every(key=>integer(settings[key],0,255))||!Array.isArray(settings.mask)||settings.mask.length!==8||!settings.mask.every(word))throw Error('Original road endpoint projection inputs required');const p=point.map(f),s=Object.fromEntries(['distance0','radius8','square12','radius16','height20'].map(key=>[key,f(settings[key])])),hit=nativeGraphNearestCurve(graph,p,64,settings.mask,{indexFlag:1,repairEqualCellDistances:options.repairEqualCellDistances??true,scratch:options.searchScratch,trace:options.trace});if(!hit)return null;const path=graph.paths[hit.segmentIndex];let node=-1,parameter=hit.parameter,projected;
 for(let side=0;side<2;side++){const candidate=path.nodes[side],position=positionAt(graph,candidate);if(!nativeGraphPointIsContinuation(graph,candidate)&&planarSquared(p,position)<mul(s.radius8,s.radius8)&&Math.abs(sub(position[2],p[2]))<s.height20){node=candidate;parameter=side;break;}}
 if(node<0&&settings.flag5){let closest=MAX;for(const candidate of path.nodes)if(nativeRoadPointNeedsJunctionSnap(graph,candidate,options.providers)){const position=positionAt(graph,candidate),distance=planarSquared(p,position);if(distance<4096&&Math.abs(sub(position[2],p[2]))<s.height20){if(distance>144){const clearance=nativeRoadJunctionClearance(graph,candidate,hit.segmentIndex,options.providers);/* Original x87 retains widened addition/multiplication here. */if((clearance+s.radius16)*(clearance+s.radius16)<distance)continue;}if(distance<closest){closest=distance;node=candidate;}}}if(node>=0&&s.square12<closest)node=-1;}
 if(node<0){
  const controls=nativeGraphPathCurve(graph,hit.segmentIndex);projected=nativeDrawingCurvePoint(controls,parameter);let closest=planarSquared(projected,p);const planar=nativeRoadPlanarProjection(p,controls,f(.1),options);if(planar!==null){const value=nativeDrawingCurvePoint(controls,planar),distance=planarSquared(p,value);if(distance<closest&&Math.abs(sub(value[2],p[2]))<=s.height20){parameter=planar;projected=value;closest=distance;}}
  const a=tangentAt(graph,path,0),b=tangentAt(graph,path,1),ia=planarInverse(a),ib=planarInverse(b),cross=f(Math.abs(sub(mul(mul(mul(ib,b[1]),ia),a[0]),mul(mul(mul(ia,a[1]),ib),b[0]))));if(cross<CROSS){const t=nativePlanarLineParameter(p,positionAt(graph,path.nodes[0]),positionAt(graph,path.nodes[1])),value=nativeDrawingCurvePoint(controls,t);if(planarSquared(value,p)<closest&&Math.abs(sub(value[2],p[2]))<=s.height20){parameter=t;projected=value;}}
  let reach=s.distance0;if(settings.flag4){const definition=registryFor(options.providers).get(kindAt(graph,path));if(!finite(definition?.width))throw Error('Original road profile width required');reach=add(mul(f(definition.width),HALF),reach);}if(mul(reach,reach)<planarSquared(p,projected)||s.height20<=Math.abs(sub(projected[2],p[2])))return null;
  const ends=graph.metadataPathEnds?.[path.nodeRecord];if(!Array.isArray(ends)||ends.length!==2||!ends.every(id=>integer(id,0,graph.paths.length-1)))throw Error('Original metadata first/last paths required');let distance=MAX;for(const candidate of[graph.paths[ends[0]].nodes[0],graph.paths[ends[1]].nodes[1]]){const square=planarSquared(projected,positionAt(graph,candidate));if(square<distance&&square<mul(s.radius16,s.radius16)){node=candidate;distance=square;}}
  if(node<0){distance=MAX;for(const candidate of path.nodes){const square=planarSquared(positionAt(graph,candidate),projected);if(square<distance&&square<mul(s.radius8,s.radius8)){node=candidate;distance=square;}}}
 }
 return{point:node,position:node>=0?positionAt(graph,node):projected,segmentIndex:hit.segmentIndex,parameter};
}
