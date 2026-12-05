import{nativeGraphConnectedPaths}from'./graph-path-ring.js';
import{nativeVehicleSelectRoute}from'./vehicle-route-selection.js';
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
// Complete 0089eed0 over explicit original graph/context records. Cost fields
// and graph construction are inputs; this query does not invent either one.
export function nativeVehicleRouteQuery(context,path,direction){
 const graph=context?.graph;
 if(!graph||!Array.isArray(graph.paths)||!integer(path,0,graph.paths.length-1)||![0,1].includes(direction)||!list(context.pathStates)||![0,1].includes(context.directionFlag)||!list(context.allowedKinds)||context.allowedKinds.length!==8||!Array.from(context.allowedKinds).every(n=>integer(n,0,0xffffffff))||!list(graph.nodeSlots)||!list(graph.nodeKinds)||!Array.isArray(context.costRecords)||context.costRecords.length!==2||!context.costRecords.every(list))throw Error('Invalid original route-query state');
 const nodes=graph.paths[path]?.nodes;if(!list(nodes)||nodes.length!==2||!integer(nodes[direction^1],0,graph.nodeFirstEncoded?.length-1))throw Error('Missing original path endpoint node');
 const adjacent=nativeGraphConnectedPaths(graph,nodes[direction^1],4);
 if(adjacent.count>4)throw Error('Original route-query node exceeds its four-entry local buffer');
 const result=[];
 for(const encoded of adjacent.encoded){
  const candidatePath=encoded>>1,candidateDirection=encoded&1,state=context.pathStates[candidatePath];
  if(!integer(state,0,255))throw Error('Missing original candidate path-state byte');
  if(state!==0&&candidateDirection===(context.directionFlag^1))continue;
  const nodeRecord=graph.paths[candidatePath]?.nodeRecord;if(!integer(nodeRecord,-0x80000000,0x7fffffff))throw Error('Missing original candidate node record');
  if(nodeRecord<0||nodeRecord>=graph.nodeSlots.length)continue;
  const slot=graph.nodeSlots[nodeRecord];if(!integer(slot,0,0xffffffff))throw Error('Invalid original node-pool slot');if(slot&1)continue;
  const kind=graph.nodeKinds[nodeRecord];if(!integer(kind,0,0xffffffff))throw Error('Missing original node kind');if(kind>=256||!(context.allowedKinds[kind>>>5]&(1<<(kind&31))))continue;
  const cost=context.costRecords[candidateDirection][candidatePath]?.value;if(!Number.isFinite(cost)||!Number.isFinite(Math.fround(cost)))throw Error('Missing original candidate route cost');
  result.push({encoded,cost:Math.fround(cost)});
 }
 return result;
}
// Bind the selector to this recovered query and the same original context
// fields. Manager predicates and persistent random state remain explicit.
export function nativeVehicleSelectQueriedRoute(context,request){
 const state=context?.routeState;
 if(!state||!Array.isArray(state.continuationCounts)||state.continuationCounts.length!==2||!state.continuationCounts.every(list))throw Error('Original queried-route context required');
 return nativeVehicleSelectRoute({
  randomState:context.randomState,
  query:(path,direction)=>nativeVehicleRouteQuery(state,path,direction),
  pathStateByte:path=>state.pathStates[path],
  pathNodeAt:(path,side)=>state.graph.paths[path]?.nodes?.[side],
  continuationCount:(path,side)=>state.continuationCounts[side][path],
  hasNodeRecord:context.hasNodeRecord,nodePathPredicate:context.nodePathPredicate,isSpecialPath:context.isSpecialPath
 },request);
}
