import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeRoadNodeBoundary,nativeRoadNodeLaneAngle,nativeRoadNodeRuntime} from './native-road-node-geometry.js';
import {nativeRoadDistanceSeed,nativeRoadDistanceRefinement} from './road-drawing-shapes.js';
import {nativeCarNoNodeLaneIntervals} from './car-lane-intervals.js';
import {roadNodeLaneAngleThreshold,roadNodeLaneHalfPeriod} from './city-transport-runtime.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
//006264b0's exact chord seed and eight00624d40 refinement iterations.
export function nativeCarBoundaryProjection(controls,point){return nativeRoadDistanceRefinement(controls,point,nativeRoadDistanceSeed(controls,point),8);}
function sourceOneSided(geometry,graph,path){
 const kind=graph.nodeKinds[graph.paths[path].nodeRecord],definition=geometry.definitions?.get(kind);
 if(typeof definition?.properties?.get!=='function')throw Error('Original car node-edge property container required');
 const value=definition.properties.get(0x0f9b2e0f);if(value===null||value?.type!==1)return false;
 const result=value.flags&0x30?value.value?.[0]:value.value;
 if(typeof result==='boolean')return result;
 if(!Number.isInteger(result)||result<0||result>255)throw Error('Original node-edge Bool required');return result!==0;
}
// Node-present branch of00723640. The first two four-lane rows are the
// existing public car consumer's minimum/maximum table. The other two rows
// retain the opposite-side source projections for their separate consumers.
export function nativeCarNodeLaneIntervals(graph,path,geometry,{style,oneSided,previous}={}){
 if(!graph||geometry?.graph!==graph||!(geometry.nodes instanceof Map)||!Array.isArray(graph.paths)||!Array.isArray(graph.pathSlots)||!Number.isInteger(path)||path<0||path>=graph.paths.length)throw Error('Original path and actual node-manager owner required');
 if(geometry.graphChangeCount!==undefined&&geometry.graphChangeCount!==graph.changeCount)throw Error('Original node manager must refresh after graph edits');
 if(graph.pathSlots[path]&1)return nativeCarNoNodeLaneIntervals(graph,path,geometry,previous,true);
 const endpoints=graph.paths[path].nodes;
 if(!endpoints.some(node=>geometry.nodes.has(node)))return nativeCarNoNodeLaneIntervals(graph,path,geometry,previous,true);
 if(!Number.isInteger(style?.laneCount)||style.laneCount<0||style.laneCount>4||![style.width,style.offset].every(finite))throw Error('Original registered car lane declarations required');
 if(oneSided===undefined)oneSided=sourceOneSided(geometry,graph,path);if(typeof oneSided!=='boolean')throw Error('Original car node-edge flag required');
 const controls=nativeGraphPathCurve(graph,path),rows=Array.from({length:4},(_,i)=>Array(4).fill(i%2));
 for(let endpoint=0;endpoint<2;endpoint++){
  const record=geometry.nodes.get(endpoints[endpoint]);if(record===undefined)continue;
  const boundary=nativeRoadNodeBoundary(record,path);if(boundary===null)throw Error('Original manager fallback boundary producer required');
  const {first,second}=boundary;if(![first,second].every(vec))throw Error('Actual source node boundary vectors required');
  let angle=f(nativeRoadNodeLaneAngle(record,path,nativeRoadNodeRuntime));if(angle>roadNodeLaneHalfPeriod)angle=sub(angle,roadNodeLaneHalfPeriod);
  const origin=oneSided?first:first.map((n,axis)=>add(mul(sub(n,second[axis]),.5),second[axis]));
  const side=negative=>{const delta=(negative?second:first).map((n,axis)=>sub(n,(negative?first:second)[axis]));const scale=div(1,f(Math.sqrt(add(add(add(mul(delta[2],delta[2]),mul(delta[1],delta[1])),mul(delta[0],delta[0])),f(1e-8)))));return delta.map(n=>mul(n,scale));};
  const directions=[side(true),side(false)];
  for(let side=0;side<2;side++){
   let retained=-1;
   for(let lane=0;lane<style.laneCount;lane++){
    let ordinal=lane;if(side===0?angle<roadNodeLaneAngleThreshold:roadNodeLaneAngleThreshold<angle)ordinal++;
    if(side===0&&oneSided)ordinal++;
    let distance=add(mul(ordinal,style.width),style.offset);
    if(angle<sub(roadNodeLaneHalfPeriod,.1)&&f(.1)<angle)distance=Math.abs(div(distance,f(Math.sin(angle))));
    const point=origin.map((n,axis)=>add(mul(directions[side][axis],distance),n));
    let parameter=f(nativeCarBoundaryProjection(controls,point));
    if(parameter===0)parameter=retained===-1?f(.001):retained;
    else if(parameter===1)parameter=retained===-1?f(.999):retained;
    rows[side*2+endpoint][lane]=parameter;retained=parameter;
   }
  }
 }
 return {minimum:rows[0],maximum:rows[1],oppositeMinimum:rows[2],oppositeMaximum:rows[3]};
}
