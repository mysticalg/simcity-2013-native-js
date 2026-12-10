import{nativeGraphConnectedPaths}from'./graph-path-ring.js';
import{nativeRouteHeapPop,nativeRouteHeapRemove,nativeRouteHeapChangePriority,nativeRouteHeapInsert}from'./route-cost-heap.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),EPS=f(.000001);
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const scalar=n=>{if(!Number.isFinite(n)||!Number.isFinite(f(n)))throw Error('Original pedestrian point-route Float required');return f(n);};
function owner(s){if(!Array.isArray(s?.graph?.paths)||!Array.isArray(s.graph.nodeFirstEncoded)||!Array.isArray(s.graph.nodeKinds)||!Array.isArray(s.nodeCosts)||!Array.isArray(s.pathTargets)||!Array.isArray(s.allowedKinds)||s.allowedKinds.length!==8||!s.allowedKinds.every(word)||!Array.isArray(s.pathWeights)||s.pathWeights.length!==2||s.heap?.records!==s.nodeCosts||!Array.isArray(s.heap.entries)||!signed(s.totalCount)||!word(s.field34)||!word(s.configuration?.word6c)||!Number.isInteger(s.controlByte7c)||s.controlByte7c<0||s.controlByte7c>255)throw Error('Original owned pedestrian point-route context required');scalar(s.configuration.float70);scalar(s.scale80);}
function cost(s,node){if(!Number.isInteger(node)||node<0||node>=s.nodeCosts.length)throw Error('Original pedestrian point-cost index required');const r=s.nodeCosts[node];if(!signed(r?.index))throw Error('Original pedestrian point-cost/heap record required');for(const key of['priority','value','desired'])scalar(r[key]);return r;}
function path(s,id){const row=s.graph.paths[id];if(!Number.isInteger(id)||id<0||!Array.isArray(row?.nodes)||row.nodes.length!==2||!signed(row.nodeRecord)||row.nodeRecord<0||row.nodeRecord>=s.graph.nodeKinds.length)throw Error('Original pedestrian path and metadata required');return row;}
function allowed(s,id){const kind=s.graph.nodeKinds[path(s,id).nodeRecord];if(!word(kind))throw Error('Original pedestrian path kind required');return kind<256&&!!(s.allowedKinds[kind>>>5]&(1<<(kind&31)));}
function targets(s,id){const r=s.pathTargets[id];if(!signed(r?.count)||!Array.isArray(r.records)||r.records.some(p=>!word(p?.key)||!Number.isFinite(p.parameter)))throw Error('Original pedestrian path target records required');return r;}
function weight(s,id,side){return scalar(s.pathWeights[side]?.[id]);}

//CompleteC2C440. Walker routes propagate endpoint POINT costs, including the
//original capacity penalty or parameter-distance mode and8-entry ring cap.
//The exact same heap records are consumed by83D270 agent-test reachability.
export function nativeRefreshPedestrianPointCost(s,node){
 owner(s);const record=cost(s,node),adjacent=nativeGraphConnectedPaths(s.graph,node,8);let desired=MAX;
 for(const encoded of adjacent.encoded.slice(0,Math.min(adjacent.count,8))){
  const id=encoded>>1,side=encoded&1;if(!allowed(s,id))continue;
  const row=targets(s,id);
  if(row.count>0){const length=f(weight(s,id,side)*scalar(s.scale80));let candidate=MAX;
   if(s.controlByte7c===0){if(length<MAX)candidate=f(f(((s.configuration.word6c|0)-row.count)|0)*scalar(s.configuration.float70));}
   else for(const target of row.records){let distance=f(scalar(target.parameter)*length);if(side===1)distance=f(length-distance);if(distance<candidate)candidate=distance;}
   if(candidate<0)candidate=0;if(candidate<desired)desired=candidate;
  }
  const next=cost(s,path(s,id).nodes[side^1]).value;
  if(next<MAX){const candidate=f(f(f(weight(s,id,side^1)*scalar(s.scale80))+next)+EPS);if(candidate<desired)desired=candidate;}
 }
 record.desired=desired;const changed=Math.abs(f(desired-record.value))>EPS,key=record.value<=desired?record.value:desired;
 if(record.index>=0){if(changed)nativeRouteHeapChangePriority(s.heap,node,key);else nativeRouteHeapRemove(s.heap,node);}
 else if(changed)nativeRouteHeapInsert(s.heap,node,key);
}
//CompleteC2C690: update opposite endpoints in the source ring order. Both
//routines cap writes/consumption at8, while60A2A0 still counts the full ring.
export function nativePropagatePedestrianPointCost(s,node){owner(s);cost(s,node);const adjacent=nativeGraphConnectedPaths(s.graph,node,8);for(const encoded of adjacent.encoded.slice(0,Math.min(adjacent.count,8))){const id=encoded>>1;if(allowed(s,id))nativeRefreshPedestrianPointCost(s,path(s,id).nodes[(encoded&1)^1]);}}
//CompleteC2C760, called even for count0 or an absent target-key removal.
export function nativeRefreshPedestrianPathCost(s,id){owner(s);const row=path(s,id);nativeRefreshPedestrianPointCost(s,row.nodes[0]);nativeRefreshPedestrianPointCost(s,row.nodes[1]);}
//CompleteC2C370, including source pop/requeue ordering. Unlike Vehicle's
//89F480 this body does not inspect a path slot or invent directional costs.
export function nativeProcessPedestrianPointCosts(s,budget){
 owner(s);if(!signed(budget)||budget>100000)throw Error('Original pedestrian route processing budget required');
 for(let i=0;i<budget&&s.heap.entries.length;i++){const node=s.heap.entries[0],record=cost(s,node);nativeRouteHeapPop(s.heap);const minimum=record.value<=record.desired?record.value:record.desired;
  if(minimum<=record.priority){if(record.value<=record.desired){record.value=MAX;nativePropagatePedestrianPointCost(s,node);nativeRefreshPedestrianPointCost(s,node);}else{record.value=record.desired;nativePropagatePedestrianPointCost(s,node);}}
  else nativeRouteHeapInsert(s.heap,node,minimum);
 }
}
//CompleteC2D150 withC2CF80/89FA70 lower-bound insertion. Count and number of
//records differ: a clamped0 change still inserts the actual target key.
export function nativeRegisterPedestrianRouteTarget(s,id,parameter,key,delta){
 owner(s);path(s,id);const row=targets(s,id);parameter=scalar(parameter);if(!word(key)||!signed(delta))throw Error('Original pedestrian target key/count required');
 const applied=Math.max(-row.count|0,delta);row.count=row.count+applied|0;s.totalCount=s.totalCount+applied|0;s.field34=(s.field34+1)>>>0;
 let low=0,high=row.records.length;while(low<high){const middle=low+((high-low)>>1);if(row.records[middle].parameter<parameter)low=middle+1;else high=middle;}row.records.splice(low,0,{parameter,key});nativeRefreshPedestrianPathCost(s,id);return low;
}
//CompleteC2D0B0. Removal clamps against POSITIVE current count, unlike the
//Vehicle directional removal kernel; only the first matching key is erased.
export function nativeRemovePedestrianRouteTarget(s,id,key,amount){
 owner(s);path(s,id);const row=targets(s,id);if(!word(key)||!signed(amount))throw Error('Original pedestrian target removal key/count required');const applied=Math.min(amount,row.count);row.count=row.count-applied|0;s.totalCount=s.totalCount-applied|0;s.field34=(s.field34-1)>>>0;
 const index=row.records.findIndex(target=>target.key===key);if(index>=0)row.records.splice(index,1);nativeRefreshPedestrianPathCost(s,id);return index;
}
//CompleteC2C980. Prefer the nearest actual positive-capacity target record;
//otherwise compare endpoint costs with the native signed-word RNG jitter.
//The optional counts belong to83FE30's actual global-target availability view.
export function nativeSelectPedestrianPointDirection(s,id,parameter,counts=null){
 owner(s);path(s,id);parameter=scalar(parameter);const row=targets(s,id);if(counts!==null&&(!Array.isArray(counts)||counts.length<row.records.length||!counts.every(signed)))throw Error('Original pedestrian target availability counts required');
 if(row.count>0){let selected=-1,distance=MAX;for(const[index,target]of row.records.entries()){const delta=Math.abs(f(scalar(target.parameter)-parameter));if(delta<distance&&(counts===null||counts[index]>0)){distance=delta;selected=target.parameter<=parameter?1:0;}}if(selected!==-1)return selected;}
 if(!word(s.randomWord68))throw Error('Original pedestrian route random word required');const floor=f(scalar(s.configuration.float74)+f(.1)),a=Math.max(f(f(weight(s,id,1)*scalar(s.scale80))*parameter),floor),b=Math.max(f(f(f(1-parameter)*weight(s,id,0))*scalar(s.scale80)),floor),nodes=path(s,id).nodes;
 const random=f(f(s.randomWord68|0)*f(2**-31));s.randomWord68=Math.imul(s.randomWord68,0x278dde6d)>>>0;
 return f(f(f(a+cost(s,nodes[0]).value)-f(b+cost(s,nodes[1]).value))+f(scalar(s.configuration.float74)*random))<0?1:0;
}
