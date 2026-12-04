import {sampleNativeRoadCurve} from './zoning-road-projection.js';
import {createNativeArcLookup} from './curve-distance.js';
// 00868f40. Inputs are the two original junction polygons and their edge-tag
// words; producing those polygons and resolving the road's nodes is separate.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
export function nativeZoningJunctionMarkers(edge,{roadKey,side,junctions}={}){
  if(!edge?.accepted||!Array.isArray(edge.curves)||!edge.curves.length||!Number.isInteger(edge.firstPiece)||edge.firstPiece<0||edge.firstPiece>=edge.curves.length||!finite(edge.rangeTotal)||edge.rangeTotal<=0||!Array.isArray(edge.distances)||edge.distances.length!==edge.curves.length*8)throw Error('Invalid native junction edge cursor');
  if(!uint32(roadKey)||!finite(side)||!Array.isArray(junctions)||junctions.length!==2)throw Error('Invalid native zoning junction inputs');
  for(const node of junctions)if(node!==null&&(!Array.isArray(node?.points)||node.points.length>65535||node.points.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))||!Array.isArray(node.edgeRoadKeys)||node.edgeRoadKeys.length!==node.points.length||!node.edgeRoadKeys.every(uint32)))throw Error('Invalid native zoning junction polygon');
  const lookup=createNativeArcLookup(edge.distances),endpoints=[sampleNativeRoadCurve(edge.curves[0],0).point,sampleNativeRoadCurve(edge.curves.at(-1),1).point];
  const markers=[{piece:edge.firstPiece,parameter:0},{piece:edge.curves.length-1,parameter:1}],positive=f(side)>0;
  for(let endpoint=0;endpoint<2;endpoint++){
    const node=junctions[endpoint];if(node===null)continue;
    for(let i=0;i<node.points.length;i++){
      const next=(i+1)%node.points.length;if(node.edgeRoadKeys[next]!==roadKey)continue;
      const chosen=(endpoint>0)===positive?next:i,p=node.points[chosen],origin=endpoints[endpoint];
      const dx=endpoint===0?f(f(p[0])-origin[0]):f(origin[0]-f(p[0])),dy=endpoint===0?f(f(p[1])-origin[1]):f(origin[1]-f(p[1]));
      const inset=f(f(Math.sqrt(f(f(dy*dy)+f(dx*dx))))+f(.2)),distance=endpoint===0?inset:f(f(edge.rangeTotal)-inset);
      if(!finite(distance))throw Error('Nonfinite native zoning junction distance');
      const marker=lookup.marker(distance);if(!marker)throw Error('Degenerate native zoning junction distance lookup');
      // Every matching edge updates the marker. The last source-order match
      // wins; do not replace this with a nearest/farthest vertex heuristic.
      markers[endpoint]={piece:marker.piece,parameter:marker.parameter};
    }
  }
  return {start:markers[0],end:markers[1]};
}
