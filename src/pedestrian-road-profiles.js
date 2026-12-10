import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeGraphConnectedPaths} from './graph-path-ring.js';
import {nativeRoadNodeBoundary} from './native-road-node-geometry.js';
import {nativeLaneCurveSamples,nativeLaneAdvance} from './lane-distance.js';
import {pedestrianBoundaryProjectionFailure} from './pedestrian-boundary-runtime.js';

const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite),EPS=2**-16;
export const nativePedestrianRoadProfileRuntime=Object.freeze({missingBoundaryParameter:pedestrianBoundaryProjectionFailure});
function curve(c){if(!Array.isArray(c)||c.length!==4||!c.every(vector))throw Error('Original manager cubic required');return c.map(p=>p.map(f));}
function weights(t){const o=sub(1,t);return[mul(mul(o,o),o),mul(mul(t,mul(o,o)),3),mul(mul(o,mul(t,t)),3),mul(mul(t,t),t)];}
function derivative(t){const twice=mul(t,2),threeSquared=mul(mul(t,t),3);return[sub(sub(mul(twice,3),3),threeSquared),add(sub(3,mul(twice,6)),mul(threeSquared,3)),sub(mul(twice,3),mul(threeSquared,3)),threeSquared];}
function secondDerivative(t){const six=mul(t,6);return[sub(6,six),sub(mul(six,3),12),sub(6,mul(six,3)),six];}
function weighted(c,w,order){return[0,1,2].map(axis=>{const terms=c.map((p,i)=>mul(p[axis],w[i]));const o=order[axis];return add(add(add(terms[o[0]],terms[o[1]]),terms[o[2]]),terms[o[3]]);});}
const initialOrder=[[2,0,1,3],[1,3,2,0],[1,3,2,0]],loopOrder=[[0,1,3,2],[1,2,3,0],[1,2,3,0]],gradientOrder=[[1,3,0,2],[1,2,3,0],[1,2,3,0]],candidateOrder=[[1,3,0,2],[1,2,3,0],[1,2,3,0]];
const square=r=>add(add(mul(r[0],r[0]),mul(r[2],r[2])),mul(r[1],r[1]));
//Complete006c83e0. Unlike00624d40 this owner permits parameters outside
//[0,1] and does not clamp the current Newton evaluation to [.001,.999].
export function nativeRoadManagerRefineBoundary(c,point,initial,iterations=8){
 c=curve(c);if(!vector(point)||!finite(initial)||!Number.isInteger(iterations)||iterations<0||iterations>1024)throw Error('Original manager boundary refinement inputs required');
 point=point.map(f);let current=f(initial),step=f(.5),best=square(weighted(c,weights(current),initialOrder).map((n,i)=>sub(n,point[i])));
 for(let i=0;i<iterations;i++){
  const r=weighted(c,weights(current),loopOrder).map((n,j)=>sub(n,point[j])),d=weighted(c,derivative(current),gradientOrder),dd=weighted(c,secondDerivative(current),gradientOrder);
  const gradient=mul(add(add(mul(r[0],d[0]),mul(d[2],r[2])),mul(d[1],r[1])),2);
  const curvature=mul(add(add(add(add(add(mul(d[0],d[0]),mul(d[1],d[1])),mul(d[2],d[2])),mul(dd[2],r[2])),mul(dd[1],r[1])),mul(r[0],dd[0])),2);
  let candidate=curvature<=0?(gradient===0?current:sub(current,div(square(r),gradient))):sub(current,div(gradient,curvature));
  candidate=Math.max(sub(current,step),Math.min(add(step,current),candidate));
  const q=weighted(c,weights(candidate),candidateOrder).map((n,j)=>sub(n,point[j])),distance=add(add(mul(q[2],q[2]),mul(q[1],q[1])),mul(q[0],q[0]));
  if(distance<best){best=distance;current=candidate;}step=mul(step,.5);
 }
 return current;
}
//Complete006c9460: its chord seed deliberately has no endpoint clamp.
export function nativeRoadManagerBoundaryProjection(c,point){
 c=curve(c);if(!vector(point))throw Error('Original manager boundary point required');
 const d=c[3].map((n,i)=>sub(n,c[0][i])),p=point.map((n,i)=>sub(f(n),c[0][i]));
 const dot=add(add(mul(p[0],d[0]),mul(p[2],d[2])),mul(p[1],d[1])),length=add(add(mul(d[0],d[0]),mul(d[2],d[2])),mul(d[1],d[1]));
 const initial=Math.abs(dot)<=EPS?0:Math.abs(length)<=EPS?f(.5):div(dot,length);
 return nativeRoadManagerRefineBoundary(c,point,initial,8);
}
//006cdb40's fresh80-byte path row. Slots10..13 contain a native vector
//owner, represented by null here rather than host-memory pointer numbers.
export function nativeConstructPedestrianRoadProfile(samples){
 if(!Array.isArray(samples)||samples.length!==10||!samples.every(finite))throw Error('Original manager ten-sample path length required');
 return [...samples.map(f),null,null,null,null,0,1,0,0,1,1];
}
//Complete006c99f0 numeric projections and006c9ae0 endpoint writes. The
//existing manager supplies the actual constructed006c64c0 node boundaries.
export function nativeRefreshPedestrianRoadEndpoint(manager,path,endpoint,profile,{missingBoundaryParameter}=nativePedestrianRoadProfileRuntime){
 const graph=manager?.graph;if(!Array.isArray(graph?.paths)||!(manager.nodes instanceof Map)||!Number.isInteger(path)||path<0||path>=graph.paths.length||![0,1].includes(endpoint)||!Array.isArray(profile)||profile.length!==20||!profile.slice(0,10).every(finite)||!finite(missingBoundaryParameter))throw Error('Original walker road-manager endpoint owners required');
 const node=graph.paths[path].nodes[endpoint],record=manager.nodes.get(node);profile[16+endpoint*2]=profile[17+endpoint*2]=endpoint;
 if(!record||nativeGraphConnectedPaths(graph,node,4).count<2||(graph.pointSlots[node]&1)){profile[14+endpoint]=endpoint;return profile;}
 const boundary=nativeRoadNodeBoundary(record,path);let parameter=f(missingBoundaryParameter);
 if(boundary!==null){
  const c=nativeGraphPathCurve(graph,path),first=nativeRoadManagerBoundaryProjection(c,boundary.first),second=nativeRoadManagerBoundaryProjection(c,boundary.second);
  profile[16+endpoint*2]=endpoint?second:first;profile[17+endpoint*2]=endpoint?first:second;
  parameter=endpoint?Math.min(first,second):Math.max(first,second);
 }
 profile[14+endpoint]=parameter===f(missingBoundaryParameter)?nativeLaneAdvance(profile.slice(0,10),{parameter:profile[14+endpoint],direction:endpoint,travel:15}).parameter:parameter;
 return profile;
}
//Actual006d1280 ordering: generate current path lengths before nodes have
//their endpoint trims applied. Deleted path slots retain their prior owner.
export function nativePedestrianRoadProfiles(manager,runtime=nativePedestrianRoadProfileRuntime,previous=[]){
 const graph=manager?.graph;if(!Array.isArray(graph?.pathSlots)||!(manager.nodes instanceof Map)||manager.graphChangeCount!==graph.changeCount||!Array.isArray(previous))throw Error('Current original road-node manager required for walking profiles');
 return graph.pathSlots.map((slot,path)=>{
  if(slot&1)return previous[path]??null;
  const profile=nativeConstructPedestrianRoadProfile(nativeLaneCurveSamples(nativeGraphPathCurve(graph,path)));
  for(const endpoint of[0,1])nativeRefreshPedestrianRoadEndpoint(manager,path,endpoint,profile,runtime);
  return profile;
 });
}
