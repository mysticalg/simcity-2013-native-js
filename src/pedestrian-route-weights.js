const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
const finiteFloat=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));

// Complete 0083bac0. The first directional vector's logical size controls
// both copies from graph+90. The native routine neither computes congestion
// nor allocates/resizes a vector. Those owners remain explicit inputs.
export function nativePreparePedestrianRouteWeights(state,graph){
 if(!Array.isArray(state?.pathWeights)||state.pathWeights.length!==2||state.pathWeights.some(rows=>!list(rows))||!list(graph?.pathLengths))throw Error('Original pedestrian route-weight vectors and declared graph lengths required');
 const count=state.pathWeights[0].length;
 if(count>100000||state.pathWeights[1].length<count||graph.pathLengths.length<count)throw Error('Original pedestrian route-weight storage is incomplete');
 for(let path=0;path<count;path++)if(!finiteFloat(graph.pathLengths[path]))throw Error('Finite original pedestrian path length required');
 for(let path=0;path<count;path++){
  state.pathWeights[0][path]=Math.fround(graph.pathLengths[path]);
  state.pathWeights[1][path]=Math.fround(graph.pathLengths[path]);
 }
}
