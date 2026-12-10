import {nativeGraphConnectedPaths,nativeGraphPathRing} from './graph-path-ring.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {collectNativeJunctionArms,layoutNativeJunctionArms,nativeOrientedAngle} from './road-junction-arms.js';
import {prepareNativeJunctionSlots} from './road-junction-preparation.js';
import {nativeJunctionCorners,nativeRoadCurveDerivative} from './road-junction-corners.js';
import * as runtime from './city-transport-runtime.js';
import * as angleRuntime from './road-node-angle-runtime.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const integer=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
// Captured DFEB44/DFEB48; provenance assets/traffic/road-node-angle-runtime.json.
export const nativeRoadNodeMetadataSentinel=Object.freeze([angleRuntime.roadNodeMissingMetadataIndex,angleRuntime.roadNodeMissingMetadataGeneration]);
export const nativeRoadNodeRuntime=Object.freeze({
 frameCandidates:[runtime.roadNodeFrameCandidate0,runtime.roadNodeFrameCandidate1,runtime.roadNodeFrameCandidate2],
 frameFallbackNormal:runtime.roadNodeFrameFallbackNormal,frameFallbackReferenceX:runtime.roadNodeFrameFallbackReferenceXZ,frameFallbackReferenceY:runtime.roadNodeFrameFallbackReferenceY,
 emptyCurveRow:runtime.roadNodeEmptyCurve,cornerEmptyCurveRow:runtime.roadNodeCornerEmptyCurve,
 cornerRotationAxis:runtime.roadNodeCornerRotationAxis,cornerReferenceVector:runtime.roadNodeCornerReferenceVector,
 quarterAngle:runtime.roadNodeDefaultAngle,halfAngle:runtime.roadNodeHalfAngle,anglePeriod:runtime.roadNodeAnglePeriod,nodeAnglePeriod:runtime.roadNodeAnglePeriod,
 // 00829600 and0051e110 consume these separately captured angle records.
 angleConstants:{quarterTurn:angleRuntime.roadArmQuarterAngle,halfTurn:angleRuntime.roadArmHalfAngle,fullTurn:angleRuntime.roadArmFullAngle,anglePi:angleRuntime.roadDistanceHalfAngle,orientedFullTurn:angleRuntime.roadOrientedFullAngle},
 metadataSentinel:nativeRoadNodeMetadataSentinel,
});
function normalized(v,epsilon=0){const scale=div(1,f(Math.sqrt(add(add(add(mul(v[0],v[0]),mul(v[1],v[1])),mul(v[2],v[2])),epsilon))));return v.map(n=>mul(n,scale));}
// Complete006c5b00 frame selection. Candidate and exceptional reference
// records are captured runtime inputs; no world-up vector is guessed.
export function nativeRoadNodeFrame(directions,options=nativeRoadNodeRuntime){
 const candidates=options.frameCandidates;
 if(!Array.isArray(directions)||directions.length>4||!directions.every(vec)||!Array.isArray(candidates)||candidates.length!==3||!candidates.every(vec)||![options.frameFallbackNormal,options.frameFallbackReferenceX,options.frameFallbackReferenceY].every(finite))throw Error('Original node frame directions and runtime vectors required');
 const minimum=candidates.map(basis=>{
  let best=f(3.4028234663852886e38);
  for(const d of directions){const cross=[sub(mul(basis[1],d[2]),mul(basis[2],d[1])),sub(mul(basis[2],d[0]),mul(basis[0],d[2])),sub(mul(basis[0],d[1]),mul(basis[1],d[0]))];const square=add(add(mul(cross[2],cross[2]),mul(cross[1],cross[1])),mul(cross[0],cross[0]));if(square<best)best=square;}
  return best;
 });
 let selected;
 if(directions.length===2){
  selected=minimum[2]<=minimum[0]&&minimum[2]<=minimum[1]?(minimum[1]<=minimum[0]?0:1):2;
 }else{
  selected=minimum[1]<=minimum[0]?(minimum[2]<=minimum[0]?0:2):(minimum[2]<=minimum[1]?1:2);
  if(minimum[selected]<f(.001))return {orientationVector:Array(3).fill(f(options.frameFallbackNormal)),referenceVector:[f(-options.frameFallbackReferenceX),f(options.frameFallbackReferenceY),f(-options.frameFallbackReferenceX)]};
 }
 return {orientationVector:candidates[selected].map(f),referenceVector:candidates[[2,0,1][selected]].map(f)};
}
// Typed graph views retain the actual source incidence ring and metadata.
// 0060b2c0 follows one other path only when its authored owner matches.
export function nativeRoadNodeTransport(graph){
 if(!Array.isArray(graph?.paths)||!Array.isArray(graph.tangents)||!Array.isArray(graph.nodePositions))throw Error('Actual original road graph required');
 const segments=new Map();
 for(let path=0;path<graph.paths.length;path++){
  if(graph.pathSlots[path]&1)continue;
  const row=graph.paths[path];
  segments.set(path,{startNode:row.nodes[0],endNode:row.nodes[1],startTangent:row.tangents[0],endTangent:row.tangents[1],pathIndex:row.nodeRecord,
   endpointConnections:[0,1].map(endpoint=>nativeGraphPathRing(graph,path,endpoint,1,4).encoded)});
 }
 return {nodes:graph.nodePositions,tangents:graph.tangents,segments,paths:new Map()};
}
function referenceAngle(a,b,normal,period){return nativeOrientedAngle(a,b,normal,{fullTurn:period});}
function sortedRecordSlots(directions,widths,frame,options){
 const angles=directions.map((d,i)=>i===0?0:referenceAngle(directions[0],d,frame.orientationVector,options.anglePeriod));
 //006CF260..006CF2A1 keeps record0 fixed. COMISS/JBE stops the insertion
 //on an unordered comparison as well as <=; native transient NaNs are local
 //ordering inputs, not invalid road geometry or substituted directions.
 const ordered=[{angle:angles[0],index:0}];
 for(let index=1;index<angles.length;index++){
  const angle=angles[index];let at=index;
  while(at>1&&ordered[at-1].angle>angle){ordered[at]=ordered[at-1];at--;}
  ordered[at]={angle,index};
 }
 const slots=ordered.map(row=>row.index);
 if(directions.length===2){
  const gap=sub(angles[slots[1]],angles[slots[0]]),tolerance=mul(options.quarterAngle,.5);
  if(sub(options.halfAngle,tolerance)<gap&&gap<add(tolerance,options.halfAngle))return [0,2,1,3];
  return gap>options.halfAngle?[0,2,3,1]:[0,1,2,3];
 }
 if(directions.length===3){
  const a=sub(angles[slots[1]],angles[slots[0]]),b=sub(angles[slots[2]],angles[slots[1]]),c=sub(options.anglePeriod,angles[slots[2]]);
  let at=0,gap=a;if(b>a){at=1;gap=b;}if(c>gap)at=2;slots.splice(at+1,0,3);
 }
 return slots;
}
function rotatedReference(angle,axis,reference){
 const theta=mul(angle,.5),s=f(Math.sin(theta)),w=f(Math.cos(theta)),[x,y,z]=axis.map(n=>mul(s,n)),[a,b,c]=reference;
 return [add(mul(add(mul(add(mul(w,y),mul(z,x)),c),mul(sub(mul(y,x),mul(w,z)),b)),2),mul(sub(1,mul(add(mul(z,z),mul(y,y)),2)),a)),
 add(mul(add(mul(sub(mul(z,y),mul(w,x)),c),mul(add(mul(w,z),mul(y,x)),a)),2),mul(sub(1,mul(add(mul(z,z),mul(x,x)),2)),b)),
 add(mul(add(mul(add(mul(w,x),mul(z,y)),b),mul(sub(mul(z,x),mul(w,y)),a)),2),mul(sub(1,mul(add(mul(x,x),mul(y,y)),2)),c))];
}
function override(definition){
 if(typeof definition?.properties?.get!=='function')throw Error('Original effective node property getter required');
 const value=definition.properties.get(0x0ee6d463);if(value===null||value?.type!==13)return 0;
 const number=value.flags&0x30?value.value?.[0]:value.value;if(!finite(number))throw Error('Original node-width override Float required');return f(number);
}
// Geometry-producing part of006ce5e0. Source path record lifetime/graphics
// is replaced by JS storage; the graph, widths, angles and corners are native.
export function nativeRoadNodeGeometry(graph,node,{definitions,profiles,transport=nativeRoadNodeTransport(graph),runtime:options=nativeRoadNodeRuntime}={}){
 const connections=nativeGraphConnectedPaths(graph,node,4).encoded,n=connections.length,center=graph.nodePositions[node];
 if(n<2||n>4||!vec(center)||typeof definitions?.get!=='function'||!Array.isArray(profiles))throw Error('Original node definitions, registered pedestrian profiles and incident graph required');
 if(options.metadataSentinel?.[0]!==-1||options.metadataSentinel?.[1]!==-1)throw Error('Captured original missing-node metadata sentinels required');
 const records=connections.map(encoded=>{const path=encoded>>>1,kind=graph.nodeKinds[graph.paths[path].nodeRecord];if(!integer(kind))throw Error('Actual original node path kind required');const definition=definitions.get(kind);if(!finite(definition?.width))throw Error('Original finalized node definition width required');return {encoded,kind,definition};});
 const overrideValues=records.map(row=>override(row.definition)),common=overrideValues.every(value=>value!==0)?overrideValues.at(-1):0;
 const directions=connections.map(encoded=>{const derivative=nativeRoadCurveDerivative(nativeGraphPathCurve(graph,encoded>>>1),encoded&1),unit=normalized(derivative,f(1e-8));return encoded&1?unit.map(n=>f(-n)):unit;});
 const armWidths=records.map(({kind,definition})=>{let inner=-1,outer=-1;const p=profiles[kind];if(common!==0)return [common,common];if(!p)throw Error('Original registered node profile/default dimensions required');if(![p.width,p.offset].every(finite))throw Error('Original registered node profile widths required');inner=mul(p.offset,2);outer=add(mul(p.width,2),inner);if(inner===0&&outer===0)inner=outer=f(definition.width);return [inner,outer];});
 const frame=nativeRoadNodeFrame(directions,options),slotRecordIndices=sortedRecordSlots(directions,armWidths,frame,options);
 const arms=collectNativeJunctionArms(transport,connections,{...frame,angleConstants:options.angleConstants}),layout=layoutNativeJunctionArms(arms.map(row=>row.angle),options.angleConstants);
 const prepared=prepareNativeJunctionSlots(transport,connections,{center,angles:arms.map(row=>row.angle),layout,nodeAnglePeriod:options.nodeAnglePeriod,emptyCurveRow:options.emptyCurveRow});
 for(let slot=0;slot<4;slot++)if(prepared.segmentIndices[slot].length===0){
  const direction=rotatedReference(prepared.angles[slot],frame.orientationVector,frame.referenceVector.map(n=>mul(n,150)));
  prepared.chains[slot][0]=[0,f(1/3),f(2/3),1].map((t,i)=>center.map((n,axis)=>i===0?f(n):add(i===3?direction[axis]:mul(direction[axis],t),n)));
 }
 const widths=[Array(4).fill(-1),Array(4).fill(-1)];
 for(let index=0;index<n;index++){
  const record=records[layout.order[index]],slot=layout.slots[index],p=profiles[record.kind];let inner=-1,outer=-1;
  if(common!==0){inner=sub(common,3);outer=common;}else if(p){inner=mul(p.offset,2);outer=mul(add(p.width,p.offset),2);}
  if(inner===0&&outer===0){inner=sub(record.definition.width,6);outer=f(record.definition.width);}
  widths[0][slot]=inner;widths[1][slot]=outer;
 }
 for(const row of widths)for(let slot=0;slot<4;slot++)if(row[slot]===-1){
  let value=row[(slot+2)%4];if(value===-1){const a=row[(slot+1)%4],b=row[(slot+3)%4];if(a!==-1&&b!==-1)value=mul(add(a,b),.5);}row[slot]=value;
 }
 const cornerOptions={angleConstants:options.angleConstants,emptyCurveRow:options.cornerEmptyCurveRow,rotationAxis:options.cornerRotationAxis,referenceVector:options.cornerReferenceVector,
  // After the16cubic array,006ce5e0's saved exception-state marker is -1.
  // Captured empty rows are all zero, so the source's tail presence is true.
  trailingCurvePresent:true,withLimits:false,repairKnownDefects:false};
 if(!options.cornerEmptyCurveRow.every(n=>n===0))throw Error('Native node exception-tail presence requires captured zero empty row');
 const corners=widths.map(width=>nativeJunctionCorners({center,angles:prepared.angles,chains:prepared.chains,widths:width},cornerOptions).points);
 let rotation=-1;
 for(const record of slotRecordIndices){if(record>=n)continue;rotation=layout.order.indexOf(record);if(rotation!==-1)break;}
 if(rotation===-1)throw Error('Original node boundary rotation unavailable');
 // The first corner call writes+44, the second+14 in the source record.
 return {node,records:records.map(({encoded,kind})=>({encoded,kind})),slotRecordIndices,pathAngles:arms.map(row=>row.angle),
  inner:corners[1].map((_,i)=>corners[1][(i+rotation)%4]),outer:corners[0].map((_,i)=>corners[0][(i+rotation)%4]),frame,prepared,widths};
}
// Complete006c64c0. Boundary vectors come from the constructed node record.
export function nativeRoadNodeBoundary(record,path){
 if(!integer(path)||!Array.isArray(record?.records)||!Array.isArray(record.slotRecordIndices)||record.slotRecordIndices.length!==4||!Array.isArray(record.inner)||record.inner.length!==4||!record.inner.every(vec))throw Error('Actual original node boundary record required');
 const slot=record.slotRecordIndices.findIndex(index=>index<record.records.length&&(record.records[index]?.encoded>>>1)===path);
 return slot===-1?null:{first:[...record.inner[(slot+3)%4]],second:[...record.inner[slot]]};
}

//006c7880→006c6b60(direction1)→006c55b0: next real arm in the constructed
//four-slot ring, followed by the positive original angular difference.
export function nativeRoadNodeLaneAngle(record,path,options=nativeRoadNodeRuntime){
 if(record===null)return options.quarterAngle;
 if(!integer(path)||!Array.isArray(record?.records)||!Array.isArray(record.slotRecordIndices)||record.slotRecordIndices.length!==4||!Array.isArray(record.pathAngles)||record.pathAngles.length!==record.records.length)throw Error('Actual original lane-angle node record required');
 const current=record.records.findIndex(row=>(row.encoded>>>1)===path);
 const slot=record.slotRecordIndices.indexOf(current);if(current===-1||slot===-1)return options.quarterAngle;
 let next=-1;
 for(let distance=1;distance<=4;distance++){
  const index=record.slotRecordIndices[(slot+distance)%4];
  if(index>=0&&index<record.records.length){next=index;break;}
 }
 if(next===-1)return options.quarterAngle;
 const delta=sub(record.pathAngles[next],record.pathAngles[current]);return delta<0?add(options.anglePeriod,delta):delta;
}
