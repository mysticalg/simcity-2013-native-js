import {nativeGraphConnectedPaths} from './graph-path-ring.js';
import {junctionCrossingAnglePeriod} from './junction-crossing-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
//Complete00721460 at both endpoints, initialized by00723640's real zero
//store. Angles use source Float32 normalization and the imported atan2 ABI.
//This is a chord direction between graph nodes, not the authored tangent.
export function nativeCarJunctionCrossingMasks(graph,path,geometry,leftHandTraffic){
 const record=graph?.paths?.[path];if(!Array.isArray(record?.nodes)||record.nodes.length!==2||!(geometry?.nodes instanceof Map)||typeof leftHandTraffic!=='boolean')throw Error('Original crossing graph, node membership and handedness required');
 const point=node=>{const v=graph.nodePositions?.[node];if(!Array.isArray(v)||v.length!==3||!v.every(finite))throw Error('Original crossing graph endpoint position required');return v;};
 const angle=(from,to)=>{const x=f(f(to[0])-f(from[0])),y=f(f(to[1])-f(from[1])),scale=f(1/f(Math.sqrt(f(f(f(y*y)+f(x*x))+f(1e-8)))));return f(Math.atan2(f(y*scale),f(x*scale)));};
 const result=[Array(4).fill(0),Array(4).fill(0)];
 for(let end=0;end<2;end++){
  const node=record.nodes[end];if(!geometry.nodes.has(node))continue;
  const origin=point(node),basis=angle(origin,point(record.nodes[end^1])),incident=nativeGraphConnectedPaths(graph,node,4),entries=incident.encoded.slice(0,Math.min(4,incident.count));
  const angles=entries.map(encoded=>{const other=graph.paths[encoded>>1]?.nodes?.[(~encoded)&1];if(!Number.isInteger(other))throw Error('Original crossing incident opposite endpoint required');let a=f(angle(origin,point(other))-basis);if(a<0)a=f(a+junctionCrossingAnglePeriod);return a;});
  for(let i=0;i<angles.length;i++)for(let j=0;j<angles.length;j++)if(angles[j]!==0&&(leftHandTraffic?angles[i]<angles[j]:angles[j]<angles[i]))result[end][i]|=1<<j;
 }
 return result;
}
