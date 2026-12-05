import{nativeZoningCurveLength,nativeZoningCurveLengthReturn}from'./zoning-curves.js';
import{validateNativeGraphSpatialIndex,nativeGraphSpatialCellRange,nativeGraphInsertSpatialPath,nativeGraphPackSpatialRange,nativeGraphRemoveSpatialPath}from'./graph-spatial-index.js';
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,f=Math.fround,MAX=f(3.4028234663852886e38);
// Recovered logical fields of 0060c540. Native allocation, spatial indexing
// and unrelated inherited/storage fields are outside this representation.
export function nativeGraphConstruct(){return{freePaths:[],pathSlots:[],paths:[],pathLengths:[],freePoints:[],pointSlots:[],pointRecords:[],nodePositions:[],nodeFirstEncoded:[],freeMetadata:[],nodeSlots:[],nodeKinds:[],nodePathCounts:[],metadataPathEnds:[],metadataGroupLinks:[],groupStack:[],groups:[],freeTangents:[],tangentCount:0,tangents:[],tangentLinks:[],recentPaths:[],tangentChangeCount:0,pointChangeCount:0,groupChangeCount:0,pathChangeCount:0,metadataChangeCount:0,changeCount:0,kindLengths:[],totalLength:0,spatialXRange:[MAX,-MAX],spatialBounds:[MAX,MAX,MAX,-MAX,-MAX,-MAX]};}
// 006234b0, with JS arrays replacing preallocated native vector storage.
export function nativeIndexPoolAllocate(freeIndices,slots){
 if(!Array.isArray(freeIndices)||!Array.isArray(slots)||slots.length>=100000)throw Error('Original index-pool storage exceeds browser guard');
 if(freeIndices.length){const index=freeIndices[freeIndices.length-1];if(!integer(index,0,slots.length-1)||!integer(slots[index],0,0xffffffff)||!(slots[index]&1))throw Error('Invalid original free index-pool entry');freeIndices.pop();slots[index]=(slots[index]+1)>>>0;return index;}
 const index=slots.length;slots.push(0);return index;
}
function tailAt(graph,first){let current=first;const seen=new Set();while(true){if(!integer(current,0,graph.paths.length*2-1)||seen.has(current))throw Error('Original graph insertion ring does not close');seen.add(current);const record=graph.paths[current>>>1];if(!record||!Array.isArray(record.ringNext)||record.ringNext.length!==2)throw Error('Missing original graph insertion link');const next=record.ringNext[current&1];if(next===first)return current;current=next;}}
// Complete 00610a90: metadata record, then the two endpoint identities. It
// does not initialize or resize the separate declared-length table.
export function nativeGraphAddPath(graph,nodeRecord,nodeA,nodeB){
 if(!graph||!Array.isArray(graph.freePaths)||!Array.isArray(graph.pathSlots)||!Array.isArray(graph.paths)||graph.paths.length!==graph.pathSlots.length||!Array.isArray(graph.nodeFirstEncoded)||!Array.isArray(graph.nodeKinds)||!Array.isArray(graph.nodePathCounts)||graph.nodeKinds.length!==graph.nodePathCounts.length||!integer(nodeRecord,-0x80000000,0x7fffffff)||nodeRecord>=graph.nodeKinds.length||![nodeA,nodeB].every(n=>integer(n,0,graph.nodeFirstEncoded.length-1))||!['pathChangeCount','metadataChangeCount','changeCount'].every(key=>integer(graph[key],0,0xffffffff)))throw Error('Original graph path construction state required');
 if(nodeRecord>=0&&!integer(graph.nodePathCounts[nodeRecord],0,0xffffffff))throw Error('Missing original metadata path count');
 const path=nativeIndexPoolAllocate(graph.freePaths,graph.pathSlots),record={nodes:[nodeA,nodeB],tangents:[-1,-1],ringNext:[-1,-1],nodeRecord};graph.paths[path]=record;
 for(let side=0;side<2;side++){
  const node=record.nodes[side],first=graph.nodeFirstEncoded[node],encoded=path*2|side;if(!integer(first,-0x80000000,0x7fffffff))throw Error('Invalid original graph first endpoint');
  if(first<0){graph.nodeFirstEncoded[node]=encoded;record.ringNext[side]=encoded;}
  else{const tail=tailAt(graph,first);record.ringNext[side]=first;graph.paths[tail>>>1].ringNext[tail&1]=encoded;}
 }
 graph.pathChangeCount=(graph.pathChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;
 if(nodeRecord>=0){graph.nodePathCounts[nodeRecord]=(graph.nodePathCounts[nodeRecord]+1)>>>0;graph.metadataChangeCount=(graph.metadataChangeCount+1)>>>0;}
 return path;
}
const vector=value=>Array.isArray(value)&&value.length===3&&value.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
// Complete 0060a370. Availability uses the declared tangent count, not a
// guessed active flag or the backing table's reserved capacity.
export function nativeGraphPathCurve(graph,path){
 const record=graph?.paths?.[path];if(!integer(path,0,0x3fffffff)||!record||!Array.isArray(record.nodes)||record.nodes.length!==2||!Array.isArray(record.tangents)||record.tangents.length!==2||!Array.isArray(graph.nodePositions)||!Array.isArray(graph.tangents)||!integer(graph.tangentCount,0,100000)||record.tangents.some(index=>!integer(index,-0x80000000,0x7fffffff)))throw Error('Original graph curve fields required');
 const points=record.nodes.map(node=>{if(!integer(node,0,graph.nodePositions.length-1)||!vector(graph.nodePositions[node]))throw Error('Missing original graph endpoint position');return graph.nodePositions[node].map(f);}),delta=points[1].map((n,axis)=>f(n-points[0][axis])),scale=f(1/3);
 const tangents=record.tangents.map(index=>{if(index<0||index>=graph.tangentCount)return delta;if(!vector(graph.tangents[index]))throw Error('Missing original graph tangent');return graph.tangents[index].map(f);});
 const controls=[points[0],points[0].map((n,axis)=>f(n+f(tangents[0][axis]*scale))),points[1].map((n,axis)=>f(n-f(tangents[1][axis]*scale))),points[1]];
 if(controls.some(point=>!vector(point)))throw Error('Original graph curve exceeds verified finite Float range');return controls;
}
// Shared 00611050 declared-length and aggregate stage. Both entry points
// preserve its separate logical table resize and incremental contribution.
function finalizeLengths(graph,path){
 if(!graph||!Array.isArray(graph.pathSlots)||!Array.isArray(graph.pathLengths)||!Array.isArray(graph.kindLengths)||!Array.isArray(graph.nodeKinds)||!integer(path,0,graph.pathSlots.length-1)||!Array.isArray(graph.spatialXRange)||graph.spatialXRange.length!==2||graph.spatialXRange.some(n=>!Number.isFinite(n))||!Number.isFinite(graph.totalLength))throw Error('Original graph finalization state required');
 const node=graph.paths?.[path]?.nodeRecord;if(!integer(node,0,graph.nodeKinds.length-1)||!integer(graph.nodeKinds[node],0,0xffffffff))throw Error('Original path metadata is required before finalization');const kind=graph.nodeKinds[node]|0;if(kind>=100000)throw Error('Original graph kind-length table exceeds browser guard');
 while(graph.pathLengths.length<graph.pathSlots.length)graph.pathLengths.push(0);graph.pathLengths.length=graph.pathSlots.length;
 const controls=nativeGraphPathCurve(graph,path),length=nativeZoningCurveLength(controls,f(.001));graph.pathLengths[path]=length;
 if(kind>=0){while(graph.kindLengths.length<=kind)graph.kindLengths.push(0);if(!Number.isFinite(graph.kindLengths[kind]))throw Error('Invalid original graph kind length');graph.kindLengths[kind]=f(f(graph.kindLengths[kind])+length);}
 graph.totalLength=f(f(graph.totalLength)+length);
 if(!Number.isFinite(graph.totalLength)||(kind>=0&&!Number.isFinite(graph.kindLengths[kind])))throw Error('Original graph aggregate length exceeds verified finite Float range');
 return controls;
}
// The narrow pre-index entry point keeps its original explicit contract.
export function nativeGraphFinalizeUnindexedPath(graph,path){
 if(graph?.spatialXRange?.[0]<=graph?.spatialXRange?.[1])throw Error('Original spatial-index finalization is required for this graph');finalizeLengths(graph,path);
}
function indexedGraph(graph){
 const index=validateNativeGraphSpatialIndex(graph.spatial);if(!Array.isArray(index.pathRanges)||f(index.bounds[0])!==f(graph.spatialXRange[0])||f(index.bounds[2])!==f(graph.spatialXRange[1]))throw Error('Original graph spatial bindings do not match');return index;
}
// Complete 00611050, including indexed insertion and saved packed ranges.
// The configured original grid and cubic angle inputs are explicit bindings.
export function nativeGraphFinalizePath(graph,path,options={}){
 const enabled=graph?.spatialXRange?.[0]<=graph?.spatialXRange?.[1],index=enabled?indexedGraph(graph):null;
 if(enabled&&(![options.anglePi,options.orientedFullTurn].every(n=>Number.isFinite(n)&&n>0)||!['undefined','boolean'].includes(typeof options.repairKnownDefects)))throw Error('Original spatial cubic angle inputs required');
 const controls=finalizeLengths(graph,path);if(!enabled)return;
 const range=nativeGraphSpatialCellRange(index,controls);nativeGraphInsertSpatialPath(index,path,controls,range,options);
 while(index.pathRanges.length<graph.pathSlots.length)index.pathRanges.push(0);index.pathRanges.length=graph.pathSlots.length;index.pathRanges[path]=nativeGraphPackSpatialRange(range);
}
// Complete 0060ce00: withdraw this path's length and spatial contribution.
// Path identity, topology, metadata counts and saved packed word remain.
export function nativeGraphRemovePathContribution(graph,path){
 if(!graph||!Array.isArray(graph.pathLengths)||!Array.isArray(graph.kindLengths)||!Array.isArray(graph.nodeKinds)||!integer(path,0,graph.pathLengths.length-1)||!Number.isFinite(graph.pathLengths[path])||!Number.isFinite(graph.totalLength)||!Array.isArray(graph.spatialXRange)||graph.spatialXRange.length!==2||graph.spatialXRange.some(n=>!Number.isFinite(n)))throw Error('Original graph path contribution state required');
 const node=graph.paths?.[path]?.nodeRecord;if(!integer(node,0,graph.nodeKinds.length-1)||!integer(graph.nodeKinds[node],0,0xffffffff))throw Error('Original path metadata required');const kind=graph.nodeKinds[node]|0;
 if(kind>=0&&!Number.isFinite(graph.kindLengths[kind]))throw Error('Original graph kind aggregate required');const enabled=graph.spatialXRange[0]<=graph.spatialXRange[1],index=enabled?indexedGraph(graph):null;
 if(enabled&&!integer(index.pathRanges[path],0,0xffffffff))throw Error('Original saved spatial range required');const length=f(graph.pathLengths[path]);graph.pathLengths[path]=0;
 if(kind>=0)graph.kindLengths[kind]=f(f(graph.kindLengths[kind])-length);graph.totalLength=f(f(graph.totalLength)-length);
 if(enabled)nativeGraphRemoveSpatialPath(index,path,index.pathRanges[path]);
}
// Complete 00611180 for supplied path identities. Length replacement uses
// one Float delta; withdrawing then adding would change rounding. Spatial
// membership is removed from the saved range before the new curve is added.
export function nativeGraphRefreshPaths(graph,paths,options={}){
 if(!Array.isArray(paths)||paths.length>100000||!Array.isArray(graph?.pathLengths))throw Error('Original path refresh inputs required');const enabled=graph?.spatialXRange?.[0]<=graph?.spatialXRange?.[1],index=enabled?indexedGraph(graph):null;
 if(enabled&&![options.anglePi,options.orientedFullTurn].every(n=>Number.isFinite(n)&&n>0))throw Error('Original refresh spatial cubic angles required');
 for(const path of paths){if(!integer(path,0,graph.pathLengths.length-1)||!Number.isFinite(graph.pathLengths[path]))throw Error('Original refresh path length required');const controls=nativeGraphPathCurve(graph,path),returned=nativeZoningCurveLengthReturn(controls,f(.001)),length=f(returned),delta=f(returned-f(graph.pathLengths[path])),kind=graph.nodeKinds[graph.paths[path].nodeRecord]|0;graph.pathLengths[path]=length;if(kind>=0){if(!Number.isFinite(graph.kindLengths[kind]))throw Error('Original refresh kind aggregate required');graph.kindLengths[kind]=f(f(graph.kindLengths[kind])+delta);}graph.totalLength=f(f(graph.totalLength)+delta);
  if(enabled){nativeGraphRemoveSpatialPath(index,path,index.pathRanges[path]);const range=nativeGraphSpatialCellRange(index,controls);nativeGraphInsertSpatialPath(index,path,controls,range,options);index.pathRanges[path]=nativeGraphPackSpatialRange(range);}
 }
}
