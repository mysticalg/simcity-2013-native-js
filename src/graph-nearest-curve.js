import{nativeGraphPathCurve}from'./graph-construction.js';
import{validateNativeGraphSpatialIndex}from'./graph-spatial-index.js';
import{nativeGraphQueryCellFrame,nativeGraphQueryCellRing}from'./graph-nearest-point.js';
import{nativePrepareRoadSearchState,nativeMergeRoadSearch,nativeRefineRoadSearch,nativePreparedRoadSearch}from'./road-drawing-shapes.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite),scratchByGraph=new WeakMap(),empty=()=>({records:[],lowerBounds:[],lowerSquared:0,upperSquared:0});
// Recovered logical fields of both 00626030-constructed search contexts.
export function nativeGraphCurveSearchScratch(){return{curves:[],curveIds:[],cells:[],primary:empty(),secondary:empty()};}
function eligible(graph,path,mask,restricted){if(!Number.isInteger(path)||path<0||path>=graph.paths.length)throw Error('Original curve query path required');const record=graph.paths[path],kind=graph.nodeKinds[record?.nodeRecord];if(!word(kind))throw Error('Original curve query kind required');return kind!==0xffffffff&&(!restricted||(kind<256&&!!(mask[kind>>>5]&(1<<(kind&31)))));}
function gather(graph,paths,mask,restricted,scratch){scratch.curves.length=0;scratch.curveIds.length=0;for(const path of paths)if(eligible(graph,path,mask,restricted)){scratch.curves.push(nativeGraphPathCurve(graph,path));scratch.curveIds.push(path);}}
// Complete 00610040 dispatch, 0060d790 pool scan and 0060e560 indexed
// preparation/merge/refinement. Optional native output buffers normalize to
// a returned hit object; all source identities and query mask are explicit.
export function nativeGraphNearestCurve(graph,position,radius,mask,options={}){
 const flag=options.indexFlag??1,repair=options.repairEqualCellDistances??true;if(!graph||!Array.isArray(graph.pathSlots)||!Array.isArray(graph.paths)||graph.pathSlots.length!==graph.paths.length||graph.paths.length>100000||!Array.isArray(graph.nodeKinds)||!vector(position)||!finite(radius)||radius<0||!Array.isArray(mask)||mask.length!==8||!mask.every(word)||!word(flag)||typeof repair!=='boolean'||(options.trace!==undefined&&!Array.isArray(options.trace)))throw Error('Original graph curve-query state required');
 let scratch=options.scratch??scratchByGraph.get(graph);if(scratch===undefined){scratch=nativeGraphCurveSearchScratch();scratchByGraph.set(graph,scratch);}if(!['curves','curveIds','cells'].every(key=>Array.isArray(scratch[key]))||!scratch.primary||!scratch.secondary)throw Error('Original curve-query scratch required');if(options.trace)options.trace.length=0;
 const point=position.map(f),restricted=mask.some(n=>n!==0),index=graph.spatial,indexed=!!(flag&255)&&!!index?.cells?.length;
 if(!indexed){const paths=[];for(let i=0;i<graph.pathSlots.length;i++){const slot=graph.pathSlots[i];if(!word(slot))throw Error('Original curve-query path slot required');if(!(slot&1))paths.push(i);}gather(graph,paths,mask,restricted,scratch);Object.assign(scratch.primary,nativePrepareRoadSearchState(scratch.curves,point,scratch.curveIds,10,MAX));return nativePreparedRoadSearch(scratch.primary.records,point,radius);}
 validateNativeGraphSpatialIndex(index);const frame=nativeGraphQueryCellFrame(index,point),initial=f(radius)>=MAX?MAX:f(f(radius)*f(radius));scratch.cells.length=0;scratch.primary.records.length=0;scratch.primary.lowerBounds.length=0;scratch.primary.lowerSquared=scratch.primary.upperSquared=initial;
 let ring=Math.max(0,frame[0]-index.width,-frame[0],frame[1]-index.height,-frame[1]);const limit=index.cells.length+index.width+index.height+2;
 for(let guard=0;guard<limit;guard++){
  if(!scratch.cells.length){if(frame[0]-ring<0&&frame[0]+ring>=index.width&&frame[1]-ring<0&&frame[1]+ring>=index.height)return nativePreparedRoadSearch(scratch.primary.records,point,radius);if(!nativeGraphQueryCellRing(index,frame,ring++,scratch.cells,repair))continue;}
  if(scratch.primary.upperSquared<=f(-scratch.cells.at(-1)[0]))return nativePreparedRoadSearch(scratch.primary.records,point,radius);const cell=scratch.cells.pop()[1];if(options.trace)options.trace.push(cell);gather(graph,index.cells[cell],mask,restricted,scratch);
  Object.assign(scratch.secondary,nativePrepareRoadSearchState(scratch.curves,point,scratch.curveIds,10,f(Math.sqrt(scratch.primary.upperSquared))));nativeMergeRoadSearch(scratch.secondary,scratch.primary);nativeRefineRoadSearch(scratch.primary,point,10);
 }
 throw Error('Original indexed curve query exceeded browser guard');
}
