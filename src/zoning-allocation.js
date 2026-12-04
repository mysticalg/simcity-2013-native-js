import {NativeZoningGenerationPool,NativeZoningCornerReferences} from './zoning-pools.js';
import {nativeZoningSegmentIntersection} from './zoning-intersection.js';
import {bindNativeZoningFrontage,nativeZoningFrontageRange} from './zoning-frontage-binding.js';
import {nativeZoningFrontage} from './zoning-frontage-geometry.js';
import {nativeZoningRoadRangeFrontage} from './zoning-road-collection.js';

// Installed 006f1f70 with 0085d7f0 geometry metrics. The engine supplies its
// terrain and parcel-index interface. This implements the road-bound allocation
// path, not destruction, occupied rezoning or a complete spatial index.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),MAX=f(3.4028234663852886e38);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const handle=id=>id===null||(typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&parseInt(id.slice(8),16)<=0x7fffffff);
function preparedShape(geometry,dimensions,metadata,store){
  const p=geometry?.points;
  if(!Array.isArray(p)||p.length!==4||p.some(v=>!Array.isArray(v)||v.length!==3||!v.every(finite)))throw Error('Invalid native frontage allocation points');
  if(!Array.isArray(dimensions)||dimensions.length!==2||!dimensions.every(finite)||dimensions.some(n=>n<0)||![geometry.field0,geometry.field4,geometry.field8].every(finite)||!uint32(geometry.color)||!uint32(geometry.field10)||!Number.isInteger(geometry.processorIndex)||geometry.processorIndex< -1||geometry.processorIndex>0x7fffffff||!Number.isInteger(geometry.blockedByte)||geometry.blockedByte<0||geometry.blockedByte>255)throw Error('Invalid native frontage allocation descriptor');
  const bounds=store.bounds;
  if(!Array.isArray(bounds)||bounds.length!==6||!bounds.every(finite)||bounds.some((n,i)=>i<3&&n>bounds[i+3]))throw Error('Invalid native frontage allocation bounds');
  const points=p.map(v=>v.map(f)),corners=[points[1].slice(),points[3].slice(),points[0].slice(),points[2].slice()];
  // The initial previous-front point is already valid in the native caller;
  // the allocator clamps the other three corners, each in XYZ.
  for(let i=1;i<4;i++)for(let axis=0;axis<3;axis++)corners[i][axis]=Math.max(f(bounds[axis]),Math.min(f(bounds[axis+3]),corners[i][axis]));
  const intersection=nativeZoningSegmentIntersection([points[1],points[3],points[0],points[2]].map(v=>v.slice(0,2)));
  if(intersection.kind){
    const sampled=store.sampleTerrain([...intersection.first,0]);
    if(!Array.isArray(sampled)||sampled.length!==3||!sampled.every(finite))throw Error('Invalid native frontage terrain sample');
    corners[1]=sampled.map(f);corners[3]=sampled.map(f);
  }
  const order=f(metadata.side)>0?[0,2,3,1]:[2,0,1,3],quad=order.map(i=>corners[i]);
  const vectors=[[sub(quad[2][0],quad[1][0]),sub(quad[2][1],quad[1][1])],[sub(quad[3][0],quad[0][0]),sub(quad[3][1],quad[0][1])]];
  const edgeSquared=vectors.map(v=>add(mul(v[0],v[0]),mul(v[1],v[1]))),lengths=edgeSquared.map(n=>f(Math.sqrt(n)));
  if(lengths.some(n=>!n||!Number.isFinite(n)))throw Error('Degenerate native frontage outward edge');
  const outward=vectors.flatMap((v,i)=>{const inverse=f(1/lengths[i]);return v.map(n=>mul(inverse,n));});
  const [a,b,c,d]=points,t=mul(add(b[1],c[1]),sub(b[0],c[0]));
  const secondTriangle=add(add(mul(add(d[1],b[1]),sub(d[0],b[0])),mul(add(d[1],c[1]),sub(c[0],d[0]))),t);
  const firstTriangle=add(add(mul(add(b[1],a[1]),sub(a[0],b[0])),mul(add(a[1],c[1]),sub(c[0],a[0]))),t);
  const delta=a.map((n,i)=>sub(n,b[i]));
  const result={corners,order,edgeSquared,outward,dimensions:[f(dimensions[1]),...lengths.map(n=>Math.min(n,f(dimensions[0])))],area:add(mul(Math.abs(secondTriangle),.5),mul(Math.abs(firstTriangle),.5)),frontageLength:f(Math.sqrt(add(add(mul(delta[2],delta[2]),mul(delta[1],delta[1])),mul(delta[0],delta[0])))),center:a.map((n,i)=>mul(add(n,b[i]),.5)),bounds:[Math.min(...corners.map(v=>v[0])),Math.min(...corners.map(v=>v[1])),-MAX,Math.max(...corners.map(v=>v[0])),Math.max(...corners.map(v=>v[1])),MAX]};
  if(![result.area,result.frontageLength,...result.outward,...result.center].every(Number.isFinite))throw Error('Nonfinite native frontage allocation metrics');
  return result;
}
export function allocateNativeZoningFrontage(store,{geometry,dimensions,metadata,previousId=null}){
  if(!(store?.frontagePool instanceof NativeZoningGenerationPool)||!(store.parcelPool instanceof NativeZoningGenerationPool)||!(store.cornerPool instanceof NativeZoningCornerReferences)||!(store.frontages instanceof Map)||!(store.parcels instanceof Map)||!Array.isArray(store.corners)||!(store.paths instanceof Map)||!(store.processorSlots instanceof Map)||typeof store.insertParcel!=='function'||typeof store.sampleTerrain!=='function')throw Error('Invalid native frontage allocation store');
  if(!metadata||!handle(metadata.pathId)||!handle(previousId)||![metadata.side,metadata.distance,metadata.total,metadata.startFraction].every(finite)||f(metadata.total)<=0)throw Error('Invalid road-bound native frontage metadata');
  nativeZoningFrontageRange(metadata);
  if(!Array.isArray(store.pathTypeMask)||store.pathTypeMask.length!==8||!store.pathTypeMask.every(uint32))throw Error('Invalid native frontage allocation path mask');
  for(const key of ['at20','at30'])if(!Array.isArray(store.endpoints?.[key])||store.endpoints[key].length!==2||!store.endpoints[key].every(handle))throw Error('Invalid native frontage allocation endpoints');
  const path=store.paths.get(metadata.pathId);
  if(path&&(!uint32(path.pathType)||path.id!==metadata.pathId))throw Error('Invalid native frontage allocation path');
  const processorSlot=geometry?.processorIndex>=0&&!geometry?.blockedByte?store.processorSlots.get(geometry.processorIndex):null;
  if(geometry?.processorIndex>=0&&!geometry?.blockedByte&&(!processorSlot||!uint32(processorSlot.field0c)||processorSlot.field0c>0xfffffffb||typeof processorSlot.dirty!=='boolean'))throw Error('Invalid native frontage processor membership');
  // Preflight capacity and all finite geometry before assigning persistent IDs.
  store.frontagePool.preflight(1);store.parcelPool.preflight(1);store.cornerPool.preflight(4);
  const shape=preparedShape(geometry,dimensions,metadata,store);
  const cornerIndices=shape.corners.map(point=>{const index=store.cornerPool.allocate();store.corners[index]=point;return index;});
  const id=store.frontagePool.allocate(),parcelId=store.parcelPool.allocate(),parcelIndex=parseInt(parcelId.slice(8),16);
  const record={id,pathId:null,pathLength:0,pathAllowed:false,zoneId:0xffffffff,zoneMetrics:[-1,Math.max(...shape.edgeSquared),-1,-1,-1,-1],dimensions:shape.dimensions,field40:f(geometry.field0),field44:f(geometry.field8),color:geometry.color,field54:geometry.field10,processorIndex:-1,groupIndex:-1,placedHandle:null,overlaps:[],area:shape.area,frontageLength:shape.frontageLength,bounds:shape.bounds,previous:null,next:null,start:0,end:0,edgeSquared:shape.edgeSquared,outward:shape.outward,parcelIndices:[],blockedByte:geometry.blockedByte,center:shape.center};
  store.frontages.set(id,record);
  const parcel={id:parcelId,corners:shape.order.map(i=>cornerIndices[i]),owner:id,references:0,mask:1};
  store.parcels.set(parcelId,parcel);
  for(const index of parcel.corners)store.cornerPool.retain(index);
  // Source 00862550 requests spatial insertion before retaining this parcel in
  // the frontage. The caller must supply that interface, not silently omit it.
  store.insertParcel(parcel);
  record.parcelIndices.push(parcelIndex);parcel.references++;
  const previous=previousId!==null&&store.frontagePool.isLive(previousId)?previousId:null;
  bindNativeZoningFrontage({id,previousId:previous,metadata},{frontages:store.frontages,paths:store.paths,endpoints:store.endpoints,pathTypeMask:store.pathTypeMask});
  if(!geometry.blockedByte){record.processorIndex=geometry.processorIndex;if(processorSlot){processorSlot.field0c+=4;processorSlot.dirty=true;}}
  for(const index of cornerIndices)store.cornerPool.release(index);
  return record;
}
export function allocateNativeZoningFrontageChain(store,curves,{geometry,dimensions,metadata,stride=8,start,end,previousId=null,arcDistances=null}){
  if(!metadata)throw Error('Invalid road-bound native frontage metadata');
  nativeZoningFrontageRange(metadata);
  const walk=nativeZoningFrontage(curves,{bounds:store.bounds,stride,depth:geometry.field4,side:metadata.side,distance:metadata.distance,startFraction:metadata.startFraction,rangeTotal:metadata.total,start,end,arcDistances});
  const ids=[];
  for(const segment of walk.records){
    const record=allocateNativeZoningFrontage(store,{geometry:{...geometry,points:segment.points},dimensions,metadata:{...metadata,distance:segment.distance,startFraction:segment.startFraction},previousId});
    previousId=record.id;ids.push(record.id);
  }
  return {ids,distance:walk.distance,startFraction:walk.startFraction,cursorDistance:walk.cursorDistance,marker:walk.marker};
}
export function allocateNativeZoningRoadRange(store,transport,pathIndex,{geometry,dimensions,metadata,width,requestedStart,requestedEnd,junctions=null,roadKey=pathIndex,previousId=null}={}){
  if(!geometry||!metadata||!handle(metadata.pathId)||metadata.pathId===null||parseInt(metadata.pathId.slice(8),16)!==pathIndex)throw Error('Invalid native collected frontage path metadata');
  const result=nativeZoningRoadRangeFrontage(transport,pathIndex,{width,side:metadata.side,requestedStart,requestedEnd,junctions,roadKey,bounds:store.bounds,stride:geometry.field0,depth:geometry.field4});
  const ids=[];
  for(const segment of result.records){
    const record=allocateNativeZoningFrontage(store,{geometry:{...geometry,points:segment.points},dimensions,metadata:{...metadata,total:result.edge.rangeTotal,distance:segment.distance,startFraction:segment.startFraction},previousId});
    previousId=record.id;ids.push(previousId);
  }
  return {ids,distance:result.distance,startFraction:result.startFraction,cursorDistance:result.cursorDistance,marker:result.marker,range:result.range};
}
