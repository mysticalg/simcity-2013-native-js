import {nativeTransportSegmentCurve} from './zoning-road-collection.js';
import {nativeDistanceCurveSample} from './curve-distance.js';
// Rectangle candidate lines from 007ddcc0. The native nearby-road basis query
// (007ccc00), per-line grading/validation (007dc3f0) and commit are external.
// This is an internal geometry component, not a replacement road-input tool.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
// Read-only executable constants used by 007c9cb0. The default orientation,
// style widths and search options come from their separate runtime providers.
export const NATIVE_ROAD_ALIGNMENT_CONSTANTS=Object.freeze({minimumParameter:f(.1),maximumParameter:f(.9),maximumDistanceSquared:1,normalizationEpsilon:f(1e-8),secondaryThreshold:f(.1)});
// Candidate preparation from 006291f0 and its gather/cull/subdivide helpers.
// Spatial pool enumeration and accelerated lookup remain separate.
export function nativePrepareRoadSearch(controls,point,segmentIndices,tolerance,radius){
  const {records,lowerSquared,upperSquared}=nativePrepareRoadSearchState(controls,point,segmentIndices,tolerance,radius);
  return{records,lowerSquared,upperSquared};
}
// Complete logical search state retains the separate lower-bound vector.
// 00628b30 leaves unused entries after pruning. Indexed merging consumes
// that vector's declared size, so those entries cannot be discarded here.
export function nativePrepareRoadSearchState(controls,point,segmentIndices,tolerance,radius){
  if(!Array.isArray(controls)||!Array.isArray(point)||point.length!==3||!point.every(finite)||!Array.isArray(segmentIndices)||controls.length!==segmentIndices.length||!finite(tolerance)||tolerance<=0||!finite(radius)||radius<0)throw Error('Invalid original road preparation inputs');
  const maximum=3.4028234663852886e38;
  let lowerSquared=f(radius)>=maximum?maximum:mul(f(radius),f(radius)),upperSquared=lowerSquared,records=[];
  for(let i=0;i<controls.length;i++){
    const record={controls:controls[i],range:[0,1],searchScale:1,segmentIndex:segmentIndices[i]};
    // Validate the complete record using the same input domain as subdivision.
    nativeSplitRoadSearchRecord(record);
    const bounds=nativeRoadSearchBounds(record.controls,point);
    if(bounds.lowerSquared<upperSquared){lowerSquared=Math.min(lowerSquared,bounds.lowerSquared);upperSquared=Math.min(upperSquared,bounds.upperSquared);records.push({...structuredClone(record),lowerSquared:bounds.lowerSquared});}
  }
  const state={records,lowerSquared,upperSquared,lowerBounds:records.map(row=>row.lowerSquared)};
  nativeCullRoadSearch(state);nativeRefineRoadSearch(state,point,tolerance);
  // The original performs three backward bubble passes, not a complete sort.
  for(let pass=0;pass<3;pass++)for(let i=state.records.length-2;i>=pass;i--)if(state.lowerBounds[i+1]<state.lowerBounds[i]){[state.records[i],state.records[i+1]]=[state.records[i+1],state.records[i]];[state.lowerBounds[i],state.lowerBounds[i+1]]=[state.lowerBounds[i+1],state.lowerBounds[i]];}
  return state;
}
// Complete 00628a50. Unlike refinement's inline pruning, this routine also
// shrinks the lower-bound vector to the retained record count.
export function nativeCullRoadSearch(state){
  if(!state||!Array.isArray(state.records)||!Array.isArray(state.lowerBounds)||state.lowerBounds.length<state.records.length||!finite(state.lowerSquared)||!finite(state.upperSquared))throw Error('Original curve-search state required');
  let retained=0;for(let i=0;i<state.records.length;i++)if(state.lowerBounds[i]<state.upperSquared){const record=state.records[i];record.lowerSquared=state.lowerBounds[i];state.records[retained]=record;state.lowerBounds[retained++]=state.lowerBounds[i];}
  state.records.length=retained;state.lowerBounds.length=retained;return state;
}
// Complete refinement control in 00628b30. The trailing lower-bound values
// are original retained scratch, not bounds invented for extra curves.
export function nativeRefineRoadSearch(state,point,tolerance){
  if(!state||!Array.isArray(state.records)||!Array.isArray(state.lowerBounds)||state.lowerBounds.length<state.records.length||!finite(state.lowerSquared)||!finite(state.upperSquared)||!Array.isArray(point)||point.length!==3||!point.every(finite)||!finite(tolerance)||tolerance<=0)throw Error('Original curve-search refinement state required');
  const maximum=3.4028234663852886e38;
  let iterations=0;
  while(state.records.length&&f(tolerance)<sub(f(Math.sqrt(state.upperSquared)),f(Math.sqrt(state.lowerSquared)))){
    if(++iterations>64||state.records.length>100000)throw Error('Original road preparation exceeded verified resource bounds');
    const oldCount=state.records.length,split=state.records.flatMap(nativeSplitRoadSearchRecord);state.lowerSquared=maximum;
    while(state.lowerBounds.length<split.length)state.lowerBounds.push(0);state.lowerBounds.length=split.length;
    for(let i=0;i<split.length;i++){const record=split[i],bounds=nativeRoadSearchBounds(record.controls,point);state.lowerSquared=Math.min(state.lowerSquared,bounds.lowerSquared);state.upperSquared=Math.min(state.upperSquared,bounds.upperSquared);state.lowerBounds[i]=bounds.lowerSquared;record.lowerSquared=bounds.lowerSquared;}
    let retained=0;for(let i=0;i<split.length;i++)if(state.lowerBounds[i]<state.upperSquared){split[retained]=split[i];state.lowerBounds[retained++]=state.lowerBounds[i];}split.length=retained;state.records=split;
    if(state.records.length>oldCount&&state.records.length>100)break;
  }
  return state;
}
// Complete 00629180's observable merge/cull state. The original copies the
// full declared lower-bound vector. Only its prefix before the new record
// count can survive the following cull, so omit copies of that dead tail.
// Existing destination surplus still participates exactly as in the source.
export function nativeMergeRoadSearch(source,target){
  if(!source||!target||source===target||!Array.isArray(source.records)||!Array.isArray(source.lowerBounds)||!Array.isArray(target.records)||!Array.isArray(target.lowerBounds)||source.records===target.records||source.lowerBounds===target.lowerBounds||source.lowerBounds.length<source.records.length||target.lowerBounds.length<target.records.length)throw Error('Original curve-search merge state required');
  for(const record of source.records)target.records.push(structuredClone(record));const needed=Math.max(0,target.records.length-target.lowerBounds.length);for(let i=0;i<needed;i++)target.lowerBounds.push(source.lowerBounds[i]);target.lowerSquared=Math.min(target.lowerSquared,source.lowerSquared);target.upperSquared=Math.min(target.upperSquared,source.upperSquared);return nativeCullRoadSearch(target);
}
// Brute-search geometry path after source pool filtering. The original caller
// supplies tolerance/radius and eligible curve identities; no spatial shortcuts.
export function nativeRoadCurveSearch(controls,point,segmentIndices,tolerance,radius){
  const prepared=nativePrepareRoadSearch(controls,point,segmentIndices,tolerance,radius);
  return nativePreparedRoadSearch(prepared.records,point,radius);
}
// Composition of the verified brute curve search, 00825300 width gate and
// 007c9cb0 alignment branches. Native runtime constants/styles are explicit.
// This does not implement the accelerated spatial-query branch of 00610040.
export function queryNativeRoadDrawingBasis(state,start,end,options){
  if(typeof options?.roadWidthForSegment!=='function')throw Error('Missing original road style width resolver');
  const indices=nativeRoadSearchCandidates(state,options.classificationMask);
  const curves=indices.map(index=>nativeTransportSegmentCurve(state,index));
  const hit=nativeRoadCurveSearch(curves,start,indices,options.searchTolerance,options.searchRadius);
  if(!hit)return null;
  const curve=curves[indices.indexOf(hit.segmentIndex)],point=nativeDrawingCurvePoint(curve,hit.parameter);
  if(!nativeDrawingRoadWidthGate(start,point,options.roadWidthForSegment(hit.segmentIndex)))return null;
  return nativeRoadDrawingHitBasis(state,hit,start,end,options);
}
// 00626890: distance to the control-point box is the lower bound;
// the farthest control point supplies the original conservative upper bound.
export function nativeRoadSearchBounds(controls,point){
  const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
  if(!Array.isArray(controls)||controls.length!==4||!controls.every(vector)||!vector(point))throw Error('Invalid original road search bounds');
  const c=controls.map(p=>p.map(f)),p=point.map(f),distance=d=>add(add(mul(d[2],d[2]),mul(d[1],d[1])),mul(d[0],d[0]));
  const clamped=p.map((value,axis)=>Math.max(Math.min(...c.map(v=>v[axis])),Math.min(Math.max(...c.map(v=>v[axis])),value)));
  const lowerSquared=distance(p.map((n,i)=>sub(n,clamped[i])));
  let upperSquared=distance(c[0].map((n,i)=>sub(n,p[i])));
  for(let i=1;i<4;i++){const square=distance(c[i].map((n,axis)=>sub(n,p[axis])));if(square>upperSquared)upperSquared=square;}
  return {lowerSquared,upperSquared};
}
// 00625710 bisects the complete 64-byte search record, not just geometry.
// searchScale preserves the still-uninterpreted float at record offset 0x38.
export function nativeSplitRoadSearchRecord(record){
  const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
  if(!Array.isArray(record?.controls)||record.controls.length!==4||!record.controls.every(vector)||!Array.isArray(record.range)||record.range.length!==2||!record.range.every(finite)||!finite(record.searchScale)||record.searchScale<0||!Number.isInteger(record.segmentIndex)||record.segmentIndex<0||record.segmentIndex>0x7fffffff)throw Error('Invalid original road search split record');
  const left=Array.from({length:4},()=>[]),right=Array.from({length:4},()=>[]),half=(a,b)=>mul(add(a,b),.5);
  for(let axis=0;axis<3;axis++){
    const [a,b,c,d]=record.controls.map(p=>f(p[axis])),bc=half(c,b),ab=half(b,a),cd=half(d,c),abc=half(bc,ab),bcd=half(cd,bc),middle=half(bcd,abc);
    [a,ab,abc,middle].forEach((n,i)=>left[i][axis]=n);[middle,bcd,cd,d].forEach((n,i)=>right[i][axis]=n);
  }
  const start=f(record.range[0]),end=f(record.range[1]),middle=half(start,end),searchScale=mul(f(record.searchScale),.5);
  return [{controls:left,range:[start,middle],searchScale,segmentIndex:record.segmentIndex},{controls:right,range:[middle,end],searchScale,segmentIndex:record.segmentIndex}];
}
// 00624d40: bounded distance refinement used by the original road search.
// Preserve float32 evaluation order, including repeated gradient terms.
export function nativeRoadDistanceRefinement(controls,point,initial,iterations=8){
  const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
  if(!Array.isArray(controls)||controls.length!==4||!controls.every(vector)||!vector(point)||!finite(initial)||!Number.isInteger(iterations)||iterations<0||iterations>1024)throw Error('Invalid original curve refinement inputs');
  const c=controls.map(p=>p.map(f)),target=point.map(f);
  const weighted=w=>[0,1,2].map(i=>add(add(mul(c[3][i],w[3]),mul(c[2][i],w[2])),add(mul(c[0][i],w[0]),mul(c[1][i],w[1]))));
  const residual=t=>{const o=sub(1,t),w=[mul(mul(o,o),o),mul(mul(t,mul(o,o)),3),mul(mul(o,mul(t,t)),3),mul(mul(t,t),t)];return weighted(w).map((v,i)=>sub(v,target[i]));};
  const distance=r=>add(add(mul(r[1],r[1]),mul(r[0],r[0])),mul(r[2],r[2]));
  let current=f(initial),best=distance(residual(current)),step=.5;
  for(let n=0;n<iterations;n++){
    const t=Math.max(f(.001),Math.min(f(.999),current)),r=residual(t);
    const d=weighted([-3,3,0,0].map((v,i)=>add(mul(add(mul(t,[-3,9,-9,3][i]),[6,-12,6,0][i]),t),v)));
    const dd=weighted([6,-12,6,0].map((v,i)=>add(mul(t,[-6,18,-18,6][i]),v)));
    const g=d.map((v,i)=>mul(v,r[i])),h=d.map((v,i)=>add(mul(dd[i],r[i]),mul(v,v)));
    const numerator=add(add(g[2],g[2]),add(add(g[0],g[0]),add(g[1],g[1])));
    const denominator=add(add(h[2],h[2]),add(add(h[0],h[0]),add(h[1],h[1])));
    let candidate=denominator<=0?(numerator===0?current:sub(t,f(add(add(mul(r[2],r[2]),mul(r[0],r[0])),mul(r[1],r[1]))/numerator))):sub(t,f(numerator/denominator));
    candidate=Math.max(sub(current,step),Math.min(add(step,current),candidate));
    if(candidate>=0&&candidate<f(.999999)){const square=distance(residual(candidate));if(square<best){current=candidate;best=square;}}
    step=mul(step,.5);
  }
  return current;
}
// Chord-projection seed passed to 00624d40 by 00626b30. This initializes
// refinement; it is not the final closest point on a curved road.
export function nativeRoadDistanceSeed(controls,point){
  const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
  if(!Array.isArray(controls)||controls.length!==4||!controls.every(vector)||!vector(point))throw Error('Invalid original curve-distance seed inputs');
  const d=controls[3].map((n,i)=>sub(f(n),f(controls[0][i]))),v=point.map((n,i)=>sub(f(n),f(controls[0][i])));
  const projection=add(add(mul(v[0],d[0]),mul(v[1],d[1])),mul(v[2],d[2]));
  if(projection<=0)return 0;
  const square=add(add(mul(d[0],d[0]),mul(d[1],d[1])),mul(d[2],d[2]));
  const result=projection<square?f(projection/square):1;
  if(!finite(result))throw Error('Nonfinite original curve-distance seed');return result;
}
// Final winner selection and local-to-source parameter mapping in 00626b30.
// Records are already prepared/subdivided by 006291f0; do not substitute raw
// whole-road records when the original search would subdivide them.
export function nativePreparedRoadSearch(records,point,radius){
  if(!Array.isArray(records)||!Array.isArray(point)||point.length!==3||!point.every(finite))throw Error('Invalid original prepared road search');
  const candidates=records.map(row=>{
    const t=nativeRoadDistanceRefinement(row.controls,point,nativeRoadDistanceSeed(row.controls,point),8),o=sub(1,t);
    const w=[mul(mul(o,o),o),mul(mul(mul(o,o),t),3),mul(mul(o,mul(t,t)),3),mul(mul(t,t),t)];
    const r=[0,1,2].map(i=>sub(add(add(add(mul(f(row.controls[3][i]),w[3]),mul(f(row.controls[2][i]),w[2])),mul(f(row.controls[1][i]),w[1])),mul(f(row.controls[0][i]),w[0])),f(point[i])));
    return {segmentIndex:row.segmentIndex,parameter:t,range:row.range,distanceSquared:add(add(mul(r[2],r[2]),mul(r[1],r[1])),mul(r[0],r[0]))};
  });
  return selectNativeRefinedRoadHit(candidates,radius);
}
// Final winner selection and local-to-source parameter mapping in 00626b30.
// Candidate refinement/subdivision must supply these distances and ranges.
export function selectNativeRefinedRoadHit(candidates,radius){
  if(!Array.isArray(candidates)||!finite(radius)||radius<0)throw Error('Invalid original nearest-road radius');
  radius=f(radius);let distance=radius>=3.4028234663852886e38?3.4028234663852886e38:mul(radius,radius),winner=null;
  for(const row of candidates){
    if(!Number.isInteger(row.segmentIndex)||row.segmentIndex<0||row.segmentIndex>0x7fffffff||!finite(row.parameter)||!finite(row.distanceSquared)||row.distanceSquared<0||!Array.isArray(row.range)||row.range.length!==2||!row.range.every(finite))throw Error('Invalid original refined road candidate');
    const value=f(row.distanceSquared);
    if(value<distance){distance=value;winner={segmentIndex:row.segmentIndex,parameter:add(mul(sub(f(row.range[1]),f(row.range[0])),f(row.parameter)),f(row.range[0])),distanceSquared:value};}
  }
  return winner;
}
// Candidate filtering in 0060d790. An empty 256-bit mask means unrestricted;
// a populated mask excludes classifications outside its unsigned 0..255 range.
export function nativeRoadSearchCandidates({generations,segments,paths},mask){
  const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
  if(!Array.isArray(generations)||!generations.every(word)||!(segments instanceof Map)||!(paths instanceof Map)||!Array.isArray(mask)||mask.length!==8||!mask.every(word))throw Error('Invalid original road search state');
  const unrestricted=mask.every(n=>n===0),result=[];
  for(let index=0;index<generations.length;index++){
    if(generations[index]&1)continue;
    const segment=segments.get(index),classification=paths.get(segment?.pathIndex)?.identity;
    if(classification===-1||classification===0xffffffff)continue;
    if(!word(classification))throw Error('Missing original road search classification');
    if(!unrestricted&&(classification>=256||!(mask[classification>>>5]&(1<<(classification&31)))))continue;
    result.push(index);
  }
  return result;
}
// 006243d0 uses factored Bernstein weights, unlike the expanded polynomial
// evaluator used by zoning. Preserve its multiply and accumulation order.
export function nativeDrawingCurvePoint(controls,parameter){
  if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))||!finite(parameter))throw Error('Invalid original drawing cubic');
  const t=f(parameter),opposite=sub(1,t),w1=mul(mul(mul(opposite,opposite),t),3),w0=mul(mul(opposite,opposite),opposite),w3=mul(mul(t,t),t),w2=mul(mul(opposite,mul(t,t)),3);
  const result=[0,1,2].map(axis=>add(add(add(mul(f(controls[1][axis]),w1),mul(f(controls[3][axis]),w3)),mul(f(controls[2][axis]),w2)),mul(f(controls[0][axis]),w0)));
  if(!result.every(finite))throw Error('Nonfinite original drawing cubic point');return result;
}
// Final planar-width gate in 00825396..008253d5. The original searches for
// one nearest candidate first, then rejects it outside half its declared width.
export function nativeDrawingRoadWidthGate(point,projectedPoint,roadWidth){
  const valid=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
  if(!valid(point)||!valid(projectedPoint)||!finite(roadWidth)||roadWidth<0)throw Error('Invalid original drawing-road width query');
  const x=sub(f(projectedPoint[0]),f(point[0])),y=sub(f(projectedPoint[1]),f(point[1]));
  const distanceSquared=add(mul(x,x),mul(y,y)),limit=mul(mul(f(roadWidth),f(roadWidth)),.25);
  if(!finite(distanceSquared)||!finite(limit))throw Error('Nonfinite original drawing-road width gate');
  return distanceSquared<=limit;
}
// 007c9cb0 after the spatial query: junction direction at an eligible endpoint,
// otherwise the original segment cubic's derivative at the supplied hit.
export function nativeRoadDrawingHitBasis(state,hit,start,end,options){
  if(hit==null)return null;
  if(!Number.isInteger(hit.segmentIndex)||hit.segmentIndex<0||!finite(hit.parameter)||!(state?.segments instanceof Map))throw Error('Invalid original drawing road hit');
  const segment=state.segments.get(hit.segmentIndex);if(!segment)throw Error('Missing original drawing road segment');
  const node=nativeRoadAlignmentEndpoint(start,hit.parameter,segment,state.nodes,options);
  if(node>=0)return nativeRoadNodeDrawingBasis(state,node,start,end,options);
  const identity=state.paths.get(segment.pathIndex)?.identity;
  if(!Number.isInteger(identity)||identity<0||identity>0xffffffff)throw Error('Missing original drawing road identity');
  return {basis:nativeDistanceCurveSample(nativeTransportSegmentCurve(state,hit.segmentIndex),hit.parameter).derivative,pathA:identity,pathB:-1};
}
// Endpoint gate in 007c9cb0 before the junction ring is traversed. Both the
// curve parameter and planar distance must pass; Z does not affect this gate.
export function nativeRoadAlignmentEndpoint(start,parameter,segment,nodes,{minimumParameter,maximumParameter,maximumDistanceSquared}={}){
  if(!Array.isArray(start)||start.length!==3||!start.every(finite)||!finite(parameter)||!Array.isArray(nodes)||![minimumParameter,maximumParameter,maximumDistanceSquared].every(finite)||minimumParameter>maximumParameter||maximumDistanceSquared<0)throw Error('Invalid original alignment endpoint query');
  const near=index=>{
    const p=nodes[index];if(!Number.isInteger(index)||index<0||!Array.isArray(p)||p.length!==3||!p.every(finite))throw Error('Missing original alignment endpoint position');
    const x=sub(f(p[0]),f(start[0])),y=sub(f(p[1]),f(start[1]));return add(mul(x,x),mul(y,y))<f(maximumDistanceSquared);
  };
  parameter=f(parameter);
  if(parameter<f(minimumParameter)&&near(segment?.startNode))return segment.startNode;
  if(parameter>f(maximumParameter)&&near(segment?.endNode))return segment.endNode;
  return -1;
}
// Node-hit branch of 007c9cb0. Spatial selection of the node/segment remains
// external; this composes the recovered ring and direction-selection rules.
export function nativeRoadNodeDrawingBasis(state,nodeIndex,start,end,{defaultBasis,normalizationEpsilon,secondaryThreshold}={}){
  const vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
  if(!vector(start)||!vector(end)||!vector(defaultBasis)||!finite(secondaryThreshold)||!(state?.paths instanceof Map)||!Array.isArray(state.tangents))throw Error('Invalid original node alignment inputs');
  const ring=nativeRoadConnectionRing(state.nodeHeads,state.segments,nodeIndex);
  const tangentFor=index=>{
    const segment=state.segments.get(index);
    if(!segment||![segment.startNode,segment.endNode].includes(nodeIndex))throw Error('Original alignment road is not incident to the node');
    const tangent=state.tangents[segment.startNode===nodeIndex?segment.startTangent:segment.endTangent];
    if(!vector(tangent))throw Error('Missing original alignment endpoint tangent');return tangent;
  };
  const result=scoreNativeRoadAlignment(ring.map(connection=>({connection,tangent:tangentFor(connection>>1)})),end.map((n,i)=>sub(f(n),f(start[i]))),normalizationEpsilon);
  const pathFor=index=>{
    const identity=state.paths.get(state.segments.get(index).pathIndex)?.identity;
    if(!Number.isInteger(identity)||identity<0||identity>0xffffffff)throw Error('Missing original alignment path identity');return identity;
  };
  return {basis:result.mostAligned<0?defaultBasis.map(f):tangentFor(result.mostAligned).map(f),
    pathA:result.mostAligned<0?-1:pathFor(result.mostAligned),
    pathB:result.leastAligned>=0&&result.leastAligned!==result.mostAligned&&result.minimum<f(secondaryThreshold)?pathFor(result.leastAligned):-1};
}
// Scoring loop 007c9e30..007c9f2c. Tangents are supplied after the native
// endpoint lookup; endpoint-bit reversal applies to scoring, not stored basis.
export function scoreNativeRoadAlignment(candidates,delta,normalizationEpsilon){
  if(!Array.isArray(candidates)||!Array.isArray(delta)||delta.length!==3||!delta.every(finite)||!finite(normalizationEpsilon)||normalizationEpsilon<=0)throw Error('Invalid original alignment scoring inputs');
  delta=delta.map(f);normalizationEpsilon=f(normalizationEpsilon);
  let maximum=-3.4028234663852886e38,minimum=3.4028234663852886e38,mostAligned=-1,leastAligned=-1;
  const scores=[];
  for(const row of candidates){
    if(!Number.isInteger(row.connection)||row.connection<0||row.connection>0x7fffffff||!Array.isArray(row.tangent)||row.tangent.length!==3||!row.tangent.every(finite))throw Error('Invalid original alignment tangent');
    const t=row.tangent.map(f),square=add(add(mul(t[0],t[0]),mul(t[1],t[1])),mul(t[2],t[2]));
    const inverse=f(1/f(Math.sqrt(add(square,normalizationEpsilon))));
    const n=t.map(v=>{const result=mul(v,inverse);return row.connection&1?f(-result):result;});
    const score=add(add(mul(n[2],delta[2]),mul(n[1],delta[1])),mul(n[0],delta[0]));
    if(!finite(score))throw Error('Nonfinite original alignment score');
    scores.push(score);
    if(score>maximum){maximum=score;mostAligned=row.connection>>1;}
    if(score<minimum){minimum=score;leastAligned=row.connection>>1;}
  }
  return {mostAligned,leastAligned,maximum,minimum,scores};
}
// 00609cd0 / 0060a160 and the ring termination in 007c9cb0. Encoded
// connections retain their endpoint bit; adjacency is not sorted by angle.
export function nativeRoadConnectionRing(nodeHeads,segments,nodeIndex){
  if(!Array.isArray(nodeHeads)||!Number.isInteger(nodeIndex)||nodeIndex<0||nodeIndex>=nodeHeads.length||!(segments instanceof Map))throw Error('Invalid original road node');
  const valid=n=>Number.isInteger(n)&&(n===-1||(n>=0&&n<=0x7fffffff));
  const first=nodeHeads[nodeIndex];if(!valid(first))throw Error('Invalid original road connection head');
  const result=[],seen=new Set();let connection=first;
  while(connection!==-1){
    if(seen.has(connection)){if(connection===first)break;throw Error('Original road adjacency entered a different cycle');}
    seen.add(connection);result.push(connection);
    const row=segments.get(connection>>1),next=row?.nextConnections?.[connection&1];
    if(!valid(next))throw Error('Missing original road endpoint adjacency');connection=next;
  }
  return result;
}
// 007ccc00: query committed transport first, then the preview transport when
// enabled. A preview hit contributes orientation but never committed path IDs.
export function resolveNativeRoadDrawingBasis({defaultBasis,queryCommitted,queryPreview,allowPreview=true}={}){
  if(!Array.isArray(defaultBasis)||defaultBasis.length!==3||!defaultBasis.every(finite)||typeof queryCommitted!=='function'||typeof allowPreview!=='boolean'||(allowPreview&&typeof queryPreview!=='function'))throw Error('Invalid original road basis providers');
  const initial={basis:defaultBasis.map(f),pathA:-1,pathB:-1};
  for(const [index,query] of [queryCommitted,...(allowPreview?[queryPreview]:[])].entries()){
    const result=query(structuredClone(initial));
    if(result==null)continue;
    if(!Array.isArray(result.basis)||result.basis.length!==3||!result.basis.every(finite)||![result.pathA,result.pathB].every(n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff))throw Error('Invalid original road basis query result');
    return {basis:result.basis.map(f),pathA:index===0?result.pathA:-1,pathB:index===0?result.pathB:-1};
  }
  return initial;
}
export function nativeRectangleRoadLines(start,end,{basis,minimumExtent,normalizationEpsilon,constrain=false}={}){
  if(![start,end].every(p=>Array.isArray(p)&&p.length===2&&p.every(finite))||
     !Array.isArray(basis)||basis.length!==3||!basis.every(finite)||
     !finite(minimumExtent)||minimumExtent<0||!finite(normalizationEpsilon)||normalizationEpsilon<0||typeof constrain!=='boolean')
    throw Error('Invalid original rectangle construction inputs');
  [start,end]=[start,end].map(p=>p.map(f));basis=basis.map(f);minimumExtent=f(minimumExtent);normalizationEpsilon=f(normalizationEpsilon);
  const dx=sub(end[0],start[0]),dy=sub(end[1],start[1]);
  const denominator=f(Math.sqrt(add(add(mul(basis[0],basis[0]),mul(basis[1],basis[1])),normalizationEpsilon)));
  const inverse=f(1/denominator),ux=mul(inverse,basis[0]),uy=mul(inverse,basis[1]),vx=f(-uy);
  let along=add(mul(uy,dy),mul(ux,dx)),across=add(mul(dy,ux),mul(vx,dx));
  if(constrain){const extent=Math.max(Math.abs(along),Math.abs(across));along=along<0?f(-extent):extent;across=across<0?f(-extent):extent;}
  if(![ux,uy,vx,along,across].every(finite))throw Error('Nonfinite original rectangle construction');
  const hasAlong=minimumExtent<Math.abs(along),hasAcross=minimumExtent<Math.abs(across),lines=[];
  if(hasAlong){
    const x=mul(ux,along),y=mul(uy,along);
    for(let i=0;i<1+Number(hasAcross);i++){
      const from=i===0?[...start]:[add(mul(vx,across),start[0]),add(mul(ux,across),start[1])];
      lines.push({from,to:[add(x,from[0]),add(y,from[1])]});
    }
  }
  if(hasAcross){
    const x=mul(vx,across),y=mul(ux,across);
    for(let i=0;i<1+Number(hasAlong);i++){
      const from=i===0?[...start]:[add(mul(ux,along),start[0]),add(mul(uy,along),start[1])];
      lines.push({from,to:[add(x,from[0]),add(y,from[1])]});
    }
  }
  if(lines.some(line=>[...line.from,...line.to].some(n=>!finite(n))))throw Error('Nonfinite original rectangle candidates');
  return lines;
}
