import{nativeGraphConnectedPaths}from'./graph-path-ring.js';
import{nativeRouteHeapPop,nativeRouteHeapRemove,nativeRouteHeapChangePriority,nativeRouteHeapInsert}from'./route-cost-heap.js';
const f=Math.fround,MAX=f(3.4028234663852886e38);
export const NATIVE_ROUTE_COST_EPSILON=f(.000001);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
function fields(state,providers){
 if(!state?.graph||!Array.isArray(state.graph.paths)||!list(state.pathStates)||!list(state.pathFlags)||![0,1].includes(state.directionFlag)||!integer(state.modeByte,0,255)||!list(state.allowedKinds)||state.allowedKinds.length!==8||!Array.from(state.allowedKinds).every(n=>integer(n,0,0xffffffff))||!Array.isArray(state.costRecords)||state.costRecords.length!==2||!Array.isArray(state.continuationCounts)||state.continuationCounts.length!==2||!Array.isArray(state.pathWeights)||state.pathWeights.length!==2||!state.heap||!Array.isArray(state.heap.entries)||!Array.isArray(state.heap.records))throw Error('Invalid original route-cost context');
 if(typeof providers?.hasNodeRecord!=='function')throw Error('Original route-cost manager predicate required');
}
function scalar(value){if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Missing original route-cost Float field');return f(value);}
function pathState(state,path){if(!integer(path,0,state.graph.paths.length-1)||!integer(state.pathStates[path],0,255)||!integer(state.pathFlags[path],0,255))throw Error('Missing original route-cost path state');}
function recordAt(state,path,direction){
 const record=state.costRecords[direction]?.[path];if(!record||state.heap.records[path*2|direction]!==record||!integer(record.index,-0x80000000,0x7fffffff))throw Error('Original route-cost record/heap alias required');
 for(const field of['priority','value','desired'])scalar(record[field]);return record;
}
function allowed(state,path){
 const graph=state.graph,node=graph.paths[path]?.nodeRecord;if(!integer(node,-0x80000000,0x7fffffff)||!list(graph.nodeSlots)||!list(graph.nodeKinds))throw Error('Missing original route-cost node record');
 if(node<0||node>=graph.nodeSlots.length)return false;
 const slot=graph.nodeSlots[node];if(!integer(slot,0,0xffffffff))throw Error('Invalid original route-cost node slot');if(slot&1)return false;
 const kind=graph.nodeKinds[node];if(!integer(kind,0,0xffffffff))throw Error('Missing original route-cost node kind');return kind<256&&!!(state.allowedKinds[kind>>>5]&(1<<(kind&31)));
}
function endpoint(state,path,side){const node=state.graph.paths[path]?.nodes?.[side];if(!integer(node,0,state.graph.nodeFirstEncoded?.length-1))throw Error('Missing original route-cost endpoint');return node;}
function relax(state,node,path,direction,providers,depth){
 if(depth>64)throw Error('Original route-cost recursion exceeded browser guard');
 pathState(state,path);if(![0,1].includes(direction))throw Error('Invalid original route-cost direction');
 const record=recordAt(state,path,direction);let count=state.continuationCounts[direction]?.[path],desired=MAX,skip=false;
 if(!integer(count,-0x80000000,0x7fffffff))throw Error('Missing original route-cost continuation count');
 if(count===0){
  if((state.modeByte!==0||state.pathFlags[path]!==1)&&(state.pathStates[path]===0||direction!==state.directionFlag))skip=true;
  else{count=state.continuationCounts[direction^1]?.[path];if(!integer(count,-0x80000000,0x7fffffff))throw Error('Missing original opposite continuation count');skip=count===0;}
 }
 if(!skip&&count>=0){const base=-f(count);if(base<MAX)desired=base;}
 const currentWeight=scalar(state.pathWeights[direction]?.[path]),adjacent=nativeGraphConnectedPaths(state.graph,node,4);
 if(adjacent.count>4)throw Error('Original route-cost node exceeds its four-entry local buffer');
 let includeCurrent=true;
 if(adjacent.count!==1){includeCurrent=providers.hasNodeRecord(node);if(typeof includeCurrent!=='boolean')throw Error('Invalid original route-cost manager predicate');}
 for(const encoded of adjacent.encoded){
  const nextPath=encoded>>1,nextDirection=encoded&1;
  if(!includeCurrent&&nextPath===path)continue;
  if(!allowed(state,nextPath))continue;
  const nextValue=scalar(recordAt(state,nextPath,nextDirection).value);if(nextValue>=MAX)continue;
  const weight=scalar(state.pathWeights[nextDirection]?.[nextPath]),length=scalar(state.graph.pathLengths?.[nextPath]);
  const candidate=f(f(f(weight+length)+nextValue)+currentWeight);if(candidate<desired)desired=candidate;
 }
 if(state.pathStates[path]===0||direction!==(state.directionFlag^1))record.desired=desired;
 else{record.desired=MAX;record.value=MAX;relax(state,endpoint(state,path,direction),path,direction^1,providers,depth+1);}
 const inconsistent=Math.abs(f(scalar(record.desired)-scalar(record.value)))>NATIVE_ROUTE_COST_EPSILON;
 const key=record.desired<=record.value&&record.value!==record.desired?record.desired:record.value,id=path*2|direction;
 if(record.index>=0){if(inconsistent)nativeRouteHeapChangePriority(state.heap,id,key);else nativeRouteHeapRemove(state.heap,id);}
 else if(inconsistent)nativeRouteHeapInsert(state.heap,id,key);
}
// Complete 0089f020; mutations share the exact records read by route queries.
export function nativeRouteCostRelax(state,node,path,direction,providers){fields(state,providers);relax(state,node,path,direction,providers,0);}
// 0089f5e0 explicitly limits its returned adjacency count to four. This differs
// from the original query/relaxation local-buffer behavior.
function updateNode(state,node,providers){
 const adjacent=nativeGraphConnectedPaths(state.graph,node,4);
 for(let i=0;i<Math.min(adjacent.count,4);i++){const encoded=adjacent.encoded[i],path=encoded>>1;if(allowed(state,path))relax(state,node,path,(encoded&1)^1,providers,0);}
}
export function nativeRouteCostUpdateNode(state,node,providers){fields(state,providers);updateNode(state,node,providers);}
// 0089f300 updates both directions using their original opposite endpoints.
export function nativeRouteCostRefreshPath(state,path,providers){fields(state,providers);pathState(state,path);relax(state,endpoint(state,path,1),path,0,providers,0);relax(state,endpoint(state,path,0),path,1,providers,0);}
// Complete 0089f410. Clamp the signed delta against the original wrapped
// negation, update both raw counts with int32 wrap, then relax that direction.
export function nativeRouteCostChangeCount(state,path,direction,delta,providers){
 fields(state,providers);pathState(state,path);if(![0,1].includes(direction)||!integer(delta,-0x80000000,0x7fffffff)||!integer(state.totalCount,-0x80000000,0x7fffffff))throw Error('Invalid original route-count change');
 recordAt(state,path,direction);const node=endpoint(state,path,direction^1),current=state.continuationCounts[direction]?.[path];if(!integer(current,-0x80000000,0x7fffffff))throw Error('Missing original route count');
 const minimum=-current|0,applied=delta<minimum?minimum:delta;
 state.continuationCounts[direction][path]=current+applied|0;state.totalCount=state.totalCount+applied|0;
 relax(state,node,path,direction,providers,0);
}
// Complete 0089f480 queue processing, including native pop/requeue order and
// active-slot checks. Its caller supplies the update budget, not the render loop.
export function nativeRouteCostProcess(state,maximumPops,providers){
 fields(state,providers);if(!integer(maximumPops,-0x80000000,100000))throw Error('Original route-cost processing budget exceeds browser guard');
 if(!list(state.graph.pathSlots))throw Error('Original route-cost path slots required');
 for(let i=0;i<maximumPops;i++){
  if(state.heap.entries.length===0)return;
  const id=state.heap.entries[0],path=id>>1,direction=id&1,record=recordAt(state,path,direction);nativeRouteHeapPop(state.heap);
  if(path<0||path>=state.graph.pathSlots.length)continue;
  const slot=state.graph.pathSlots[path];if(!integer(slot,0,0xffffffff))throw Error('Invalid original route-cost path slot');if(slot&1)continue;
  const node=endpoint(state,path,direction),minimum=record.value<=record.desired?record.value:record.desired;
  if(minimum<=record.priority){
   if(record.value<=record.desired){record.value=MAX;updateNode(state,node,providers);relax(state,endpoint(state,path,direction^1),path,direction,providers,0);}
   else{record.value=record.desired;updateNode(state,node,providers);}
  }else nativeRouteHeapInsert(state.heap,id,minimum);
 }
}
// Complete 0089ee20; raw result 2 means equal directional cost, not a guessed lane.
export function nativeRouteCostDirection(state,path){pathState(state,path);if(![0,1].includes(state.directionFlag))throw Error('Invalid original route-cost direction flag');if(state.pathStates[path]!==0)return state.directionFlag;const a=scalar(recordAt(state,path,0).value),b=scalar(recordAt(state,path,1).value);return a<b?0:a<=b?2:1;}
