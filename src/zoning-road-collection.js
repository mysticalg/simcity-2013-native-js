import {offsetNativeZoningCurve,nativeZoningCurveLength} from './zoning-curves.js';
import {nativeCurveArcSamples} from './curve-distance.js';
import {nativeZoningFrontage} from './zoning-frontage-geometry.js';
import {classifyNativeZoningRoadRange} from './zoning-road-ranges.js';
import {nativeZoningJunctionMarkers} from './zoning-junction-limits.js';
// 0060a370 segment cubic, 0060d640 road-part chain, 008691b0 offset collection.
// Connectivity is the explicit result of the original 0060a0e0 query with
// flags (1,1,1), not geometric proximity or a replacement road graph search.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const integer=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
function transportState(s){
  if(!Array.isArray(s?.nodes)||!Array.isArray(s.tangents)||!(s.segments instanceof Map)||!(s.paths instanceof Map))throw Error('Invalid native transport collection state');
}
function segmentAt(s,index){
  if(!integer(index)||!s.segments.has(index))throw Error('Absent native transport segment');
  return s.segments.get(index);
}
function point(array,index){
  const p=integer(index)?array[index]:null;
  if(!Array.isArray(p)||p.length!==3||!p.every(finite))throw Error('Invalid native transport point');return p.map(f);
}
export function nativeTransportSegmentCurve(s,index){
  transportState(s);const row=segmentAt(s,index),start=point(s.nodes,row.startNode),end=point(s.nodes,row.endNode);
  const delta=end.map((n,i)=>f(n-start[i]));
  const tangent=index=>{
    if(!Number.isInteger(index)||index< -0x80000000||index>0x7fffffff)throw Error('Invalid native transport tangent index');
    return index>=0&&index<s.tangents.length?point(s.tangents,index):delta;
  };
  const a=tangent(row.startTangent),b=tangent(row.endTangent),third=f(1/3);
  const controls=[start,start.map((n,i)=>f(n+f(a[i]*third))),end.map((n,i)=>f(n-f(b[i]*third))),end];
  if(controls.some(p=>!p.every(finite)))throw Error('Nonfinite native transport cubic');return controls;
}
export function collectNativeTransportCurves(s,pathIndex){
  transportState(s);if(!integer(pathIndex))throw Error('Invalid native transport path index');
  const path=s.paths.get(pathIndex);
  if(!path||!Number.isInteger(path.firstSegment)||path.firstSegment< -1||!integer(path.segmentCount)||path.segmentCount>1024)throw Error('Invalid native transport road-part record');
  const curves=[],segmentIndices=[];let current=path.firstSegment;
  for(let i=0;i<path.segmentCount&&current!==-1;i++){
    const segment=segmentAt(s,current);
    if(!integer(segment.pathIndex)||!Array.isArray(segment.connections)||segment.connections.some(n=>!integer(n)||n>0x7ffffffe))throw Error('Invalid native transport connection result');
    curves.push(nativeTransportSegmentCurve(s,current));segmentIndices.push(current);
    if(segment.connections.length!==1)current=-1;
    else{
      const next=segment.connections[0]>>1,other=segmentAt(s,next);
      current=other.pathIndex===segment.pathIndex?next:-1;
    }
  }
  // The original returns its declared count even after early chain exit.
  // Refuse those unwritten native vector slots before creating any parcels.
  if(curves.length!==path.segmentCount)throw Error('Incomplete native transport curve chain');
  return {curves,segmentIndices};
}
export function collectNativeZoningRoadEdge(s,pathIndex,{width,side}={}){
  if(![width,side].every(finite))throw Error('Invalid native zoning road-edge offset');
  const collected=collectNativeTransportCurves(s,pathIndex);
  if(!collected.curves.length)return {accepted:false,curves:[],segmentIndices:[],lengths:[],rangeTotal:null,distances:[],firstPiece:null};
  const offset=f(f(width)*f(side));
  if(!finite(offset))throw Error('Nonfinite native zoning road-edge offset');
  const curves=collected.curves.map(curve=>{
    const result=offsetNativeZoningCurve(curve,offset);
    if(!result)throw Error('Degenerate native zoning road-edge offset');return result;
  });
  const lengths=curves.map(curve=>nativeZoningCurveLength(curve,.001));
  let rangeTotal=0;for(const n of lengths)rangeTotal=f(rangeTotal+n);
  if(!finite(rangeTotal))throw Error('Nonfinite native zoning road-edge total');
  if(rangeTotal<f(1/65536))return {accepted:false,curves:[],segmentIndices:collected.segmentIndices,lengths,rangeTotal,distances:[],firstPiece:null};
  let firstPiece=0;while(firstPiece<lengths.length&&lengths[firstPiece]<=0)firstPiece++;
  const distances=[];let prefix=0;
  for(const curve of curves){
    const arc=nativeCurveArcSamples(curve,{offset:prefix});
    if(!arc)throw Error('Degenerate native zoning road-edge distance table');
    distances.push(...arc.distances);prefix=arc.distances.at(-1);
  }
  return {accepted:true,curves,segmentIndices:collected.segmentIndices,lengths,rangeTotal,distances,firstPiece};
}
// Compose the recovered collector and frontage walker for explicit ranges.
// The caller still owns 006f4d30's range classification and persistent lifecycle.
export function nativeZoningRoadFrontage(s,pathIndex,{width,side,...walkOptions}={}){
  const edge=collectNativeZoningRoadEdge(s,pathIndex,{width,side});
  return {edge,frontage:edge.accepted?nativeZoningFrontage(edge.curves,{...walkOptions,side,rangeTotal:edge.rangeTotal,arcDistances:edge.distances}):null};
}
export function nativeZoningRoadRangeFrontage(s,pathIndex,{width,side,requestedStart,requestedEnd,junctions=null,roadKey=pathIndex,...walkOptions}={}){
  const edge=collectNativeZoningRoadEdge(s,pathIndex,{width,side});
  if(!edge.accepted)return {edge,range:null,sections:[],records:[],distance:0,startFraction:0,cursorDistance:null,marker:null};
  const fullStart={piece:edge.firstPiece,parameter:0},fullEnd={piece:edge.curves.length-1,parameter:1};
  if(junctions!==null){
    if(requestedStart!==undefined||requestedEnd!==undefined)throw Error('Ambiguous native junction and explicit range inputs');
    const markers=nativeZoningJunctionMarkers(edge,{roadKey,side,junctions});requestedStart=markers.start;requestedEnd=markers.end;
  }
  const range=classifyNativeZoningRoadRange({fullStart,fullEnd,requestedStart:requestedStart??fullStart,requestedEnd:requestedEnd??fullEnd});
  const sections=[],records=[];let distance=0,startFraction=0,last;
  for(const interval of range.sections){
    const walk=nativeZoningFrontage(edge.curves,{...walkOptions,...interval,side,distance,startFraction,rangeTotal:edge.rangeTotal,arcDistances:edge.distances});
    sections.push(walk);records.push(...walk.records);distance=walk.distance;startFraction=walk.startFraction;last=walk;
  }
  return {edge,range,sections,records,distance,startFraction,cursorDistance:last.cursorDistance,marker:last.marker};
}
