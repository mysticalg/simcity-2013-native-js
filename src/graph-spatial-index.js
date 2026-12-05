import{nativeDirectedSegmentCurveIntersections}from'./curve-intersections.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function validateNativeGraphSpatialIndex(index){
 if(!index||!integer(index.width,1,256)||!integer(index.height,1,256)||!Array.isArray(index.bounds)||index.bounds.length!==4||!index.bounds.every(finite)||index.bounds[0]>=index.bounds[2]||index.bounds[1]>=index.bounds[3]||!Array.isArray(index.cells)||index.cells.length!==index.width*index.height)throw Error('Original graph spatial grid required');
 const extentX=sub(f(index.bounds[2]),f(index.bounds[0])),extentY=sub(f(index.bounds[3]),f(index.bounds[1]));if(!finite(extentX)||!finite(extentY)||extentX<=0||extentY<=0)throw Error('Original graph spatial extent must be positive finite Float');
 return index;
}
function controlsValid(controls){if(!Array.isArray(controls)||controls.length!==4||controls.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite)))throw Error('Original graph spatial curve required');}
// 0060ac70 -> 00625b70 uses the control hull, not derivative extrema.
export function nativeGraphSpatialCellRange(index,controls){
 validateNativeGraphSpatialIndex(index);controlsValid(controls);const [x,y,maxX,maxY]=index.bounds.map(f),sx=div(index.width,sub(maxX,x)),sy=div(index.height,sub(maxY,y)),epsilon=f(.000001);
 const xs=controls.map(p=>f(p[0])),ys=controls.map(p=>f(p[1]));
 return [clamp(Math.floor(mul(sx,sub(Math.min(...xs),x))),0,index.width-1)&255,clamp(Math.ceil(add(mul(sx,sub(Math.max(...xs),x)),epsilon)),1,index.width)&255,clamp(Math.floor(mul(sy,sub(Math.min(...ys),y))),0,index.height-1)&255,clamp(Math.ceil(add(mul(sy,sub(Math.max(...ys),y)),epsilon)),1,index.height)&255];
}
export function nativeGraphPackSpatialRange(range){if(!Array.isArray(range)||range.length!==4||range.some(n=>!integer(n,0,255)))throw Error('Original packed graph cell range required');return(range[0]|range[1]<<8|range[2]<<16|range[3]<<24)>>>0;}
export function nativeGraphUnpackSpatialRange(word){if(!integer(word,0,0xffffffff))throw Error('Original packed graph cell word required');return[word&255,word>>>8&255,word>>>16&255,word>>>24];}
function lowerBound(values,value){let first=0,count=values.length;while(count>0){const half=count>>>1,middle=first+half;if(values[middle]<value){first=middle+1;count-=half+1;}else count=half;}return first;}
function cell(index,x,y){if(!integer(x,0,index.width-1)||!integer(y,0,index.height-1)||!Array.isArray(index.cells[y*index.width+x]))throw Error('Original graph spatial cell is out of range');return index.cells[y*index.width+x];}
function insert(index,x,y,path){const values=cell(index,x,y),at=lowerBound(values,path);if(values[at]!==path)values.splice(at,0,path);}
// Complete 00610f00 / 0060db70 over logical sorted cell vectors. JS vector
// growth is an adaptation. Original curve-root angle inputs remain explicit.
export function nativeGraphInsertSpatialPath(index,path,controls,range,options={}){
 validateNativeGraphSpatialIndex(index);controlsValid(controls);nativeGraphPackSpatialRange(range);if(!integer(path,0,0x7fffffff))throw Error('Original spatial path identity required');
 const[x0,x1,y0,y1]=range;
 if(y0+1===y1||x0+1===x1){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)insert(index,x,y,path);return;}
 const [minX,minY,maxX,maxY]=index.bounds.map(f),width=sub(maxX,minX),height=sub(maxY,minY),sx=div(index.width,width),sy=div(index.height,height);
 for(const point of[controls[0],controls[3]])insert(index,clamp(Math.floor(mul(sub(f(point[0]),minX),sx)),0,index.width-1),clamp(Math.floor(mul(sub(f(point[1]),minY),sy)),0,index.height-1),path);
 const invX=div(1,index.width),invY=div(1,index.height),lowerX=add(minX,mul(mul(x0,invX),width)),lowerY=add(mul(mul(y0,invY),height),minY),verticalLength=sub(add(mul(mul(y1,invY),height),minY),lowerY),horizontalLength=sub(add(minX,mul(mul(x1,invX),width)),lowerX),rootOptions={...options,repairKnownDefects:options.repairKnownDefects??false};
 for(let x=x0+1;x<x1;x++){
  const coordinate=add(mul(mul(x,width),invX),minX),hits=nativeDirectedSegmentCurveIntersections([coordinate,lowerY,0],[0,verticalLength,0],controls,rootOptions);
  for(const hit of hits){const y=clamp(Math.floor(add(mul(y1-y0,hit.lineT),y0)),y0,y1-1);insert(index,x,y,path);insert(index,x-1,y,path);}
 }
 for(let y=y0+1;y<y1;y++){
  const coordinate=add(mul(mul(y,height),invY),minY),hits=nativeDirectedSegmentCurveIntersections([lowerX,coordinate,0],[horizontalLength,0,0],controls,rootOptions);
  for(const hit of hits){const x=clamp(Math.floor(add(mul(x1-x0,hit.lineT),x0)),x0,x1-1);insert(index,x,y,path);insert(index,x,y-1,path);}
 }
}
// 0060ce00 removes membership over the saved packed control-hull range.
// The source leaves the saved packed word intact; it is not a clear operation.
export function nativeGraphRemoveSpatialPath(index,path,word){validateNativeGraphSpatialIndex(index);if(!integer(path,0,0x7fffffff))throw Error('Original spatial path identity required');const[x0,x1,y0,y1]=nativeGraphUnpackSpatialRange(word);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const values=cell(index,x,y),at=lowerBound(values,path);if(values[at]===path)values.splice(at,1);}}
