import{nativeIndexPoolAllocate,nativeGraphAddPath,nativeGraphFinalizePath}from'./graph-construction.js';
import{validateNativeGraphSpatialIndex}from'./graph-spatial-index.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,word=n=>integer(n,0,0xffffffff),signed=n=>integer(n,-0x80000000,0x7fffffff),vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
function attachMetadata(graph,record){
 if(!graph.groupStack.length){graph.metadataGroupLinks[record]=[-1,-1];return;}
 const group=graph.groupStack.at(-1),row=graph.groups[group];graph.metadataGroupLinks[record]=[group,row[0]];row[3]=(row[3]+1)|0;row[0]=record;graph.groupChangeCount=(graph.groupChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;
}
// Complete 00623280 and the consumed logical vector sizes. New tangent
// coordinates are assigned before finalization; unwritten native defaults
// are not exposed as coordinates. Link-vector fill is the original zero.
function allocateTangent(graph){
 let id;if(graph.freeTangents.length){id=graph.freeTangents.at(-1);if(!integer(id,0,graph.tangentCount-1))throw Error('Original free tangent identity required');graph.freeTangents.pop();}else{if(graph.tangentCount>=100000)throw Error('Original tangent pool exceeds browser guard');id=graph.tangentCount++;}
 while(graph.tangents.length<graph.tangentCount)graph.tangents.push(null);graph.tangents.length=graph.tangentCount;
 while(graph.tangentLinks.length<graph.tangentCount)graph.tangentLinks.push(0);graph.tangentLinks.length=graph.tangentCount;return id;
}
export{allocateTangent as nativeGraphAllocateTangent};
const delta=(a,b)=>b.map((value,axis)=>sub(f(value),f(a[axis])));
function smooth(current,next){
 const a=f(Math.sqrt(add(add(mul(current[0],current[0]),mul(current[1],current[1])),mul(current[2],current[2])))),b=f(Math.sqrt(add(add(mul(next[0],next[0]),mul(next[2],next[2])),mul(next[1],next[1])))),average=current.map((value,axis)=>mul(add(next[axis],value),.5)),size=f(Math.sqrt(add(add(mul(average[2],average[2]),mul(average[1],average[1])),mul(average[0],average[0]))));
 let scale=div(mul(a<=b?a:b,1.5),size);if(scale>1)scale=1;const result=average.map(n=>mul(n,scale));if(!vector(result))throw Error('Original polyline produced nonfinite tangent');return result;
}
// Complete 00613560 -> 00612ac0 over explicit point IDs and kind index.
// JS arrays replace native storage; spatial admission/point sharing is not
// guessed here. Returned paths normalize optional caller output buffers.
export function nativeGraphAddPolyline(graph,kind,points,options={}){
 if(!graph||!signed(kind)||!Array.isArray(points)||points.length>100000||!['freeMetadata','nodeSlots','nodeKinds','nodePathCounts','metadataPathEnds','metadataGroupLinks','nodePositions','pointSlots','groups','groupStack','freeTangents','tangents','tangentLinks','recentPaths'].every(key=>Array.isArray(graph[key]))||!['metadataChangeCount','groupChangeCount','tangentChangeCount','changeCount'].every(key=>word(graph[key]))||!integer(graph.tangentCount,0,100000)||graph.tangents.length!==graph.tangentCount||graph.tangentLinks.length!==graph.tangentCount||['nodeKinds','nodePathCounts','metadataPathEnds','metadataGroupLinks'].some(key=>graph[key].length!==graph.nodeSlots.length))throw Error('Original graph polyline creation state required');
 for(const point of points)if(!integer(point,0,graph.nodePositions.length-1)||!vector(graph.nodePositions[point])||!word(graph.pointSlots[point])||(graph.pointSlots[point]&1))throw Error('Original active polyline point required');
 for(let i=1;i<points.length;i++){const v=delta(graph.nodePositions[points[i-1]],graph.nodePositions[points[i]]),size=add(add(mul(v[0],v[0]),mul(v[1],v[1])),mul(v[2],v[2]));if(!Number.isFinite(size)||size<=0)throw Error('Degenerate original polyline segment rejected before allocation');}
 if(graph.groupStack.length){const group=graph.groupStack.at(-1),row=graph.groups[group];if(!integer(group,0,graph.groups.length-1)||!Array.isArray(row)||row.length!==6||!row.every(signed))throw Error('Original active metadata group required');}
 if(points.length>1&&graph.spatialXRange?.[0]<=graph.spatialXRange?.[1]){validateNativeGraphSpatialIndex(graph.spatial);if(!Array.isArray(graph.spatial.pathRanges)||![options.anglePi,options.orientedFullTurn].every(n=>Number.isFinite(n)&&n>0))throw Error('Original polyline spatial bindings required');}
 const record=nativeIndexPoolAllocate(graph.freeMetadata,graph.nodeSlots);
 while(graph.nodeKinds.length<graph.nodeSlots.length){graph.nodeKinds.push(0xffffffff);graph.nodePathCounts.push(0xffffffff);graph.metadataPathEnds.push([-1,-1]);graph.metadataGroupLinks.push([-1,-1]);}
 graph.metadataChangeCount=(graph.metadataChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;
 graph.nodeKinds[record]=kind>>>0;graph.nodePathCounts[record]=0;graph.metadataPathEnds[record]=[-1,-1];attachMetadata(graph,record);graph.recentPaths.length=0;
 let start=-1;
 for(let i=0;i<points.length-1;i++){
  const path=nativeGraphAddPath(graph,record,points[i],points[i+1]),difference=delta(graph.nodePositions[points[i]],graph.nodePositions[points[i+1]]);graph.recentPaths.push(path);
  if(i===0){graph.metadataPathEnds[record][0]=path;start=allocateTangent(graph);graph.tangents[start]=difference;graph.tangentLinks[start]=path*2;}
  graph.paths[path].tangents[0]=start;const end=allocateTangent(graph);graph.tangentLinks[end]=path*2|1;
  if(i<points.length-2)graph.tangents[end]=smooth(difference,delta(graph.nodePositions[points[i+1]],graph.nodePositions[points[i+2]]));
  else{graph.tangents[end]=difference;graph.metadataPathEnds[record][1]=path;}
  graph.paths[path].tangents[1]=end;start=end;
 }
 graph.tangentChangeCount=(graph.tangentChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;
 for(const path of graph.recentPaths)nativeGraphFinalizePath(graph,path,options);
 return{nodeRecord:record,paths:[...graph.recentPaths]};
}
