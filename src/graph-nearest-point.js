import{validateNativeGraphSpatialIndex}from'./graph-spatial-index.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(f(n))),scratchByGraph=new WeakMap(),bits=new DataView(new ArrayBuffer(4));
function floatBits(value){bits.setFloat32(0,value,true);return bits.getUint32(0,true);}
// 00609ce0's signed Float rounding and integer-bit extraction.
function cellCoordinate(value){const magic=value<0?-8388608:8388608,rounded=sub(add(value,magic),magic),floor=sub(rounded,sub(rounded,value)>0?1:0);return(floatBits(add(floor,12582912))-0x4b400000)|0;}
function frameFor(index,point){const width=div(sub(f(index.bounds[2]),f(index.bounds[0])),f(index.width)),height=div(sub(f(index.bounds[3]),f(index.bounds[1])),f(index.height)),x=div(sub(point[0],f(index.bounds[0])),width),y=div(sub(point[1],f(index.bounds[1])),height);if(![x,y].every(n=>Number.isFinite(n)&&Math.abs(n)<4194304))throw Error('Original point query exceeds cell-coordinate browser guard');const cx=cellCoordinate(x),cy=cellCoordinate(y);return[cx,cy,sub(point[0],add(mul(f(cx),width),f(index.bounds[0]))),sub(point[1],add(mul(f(cy),height),f(index.bounds[1]))),width,height,index.width,index.height,index.width-cx-1,index.height-cy-1];}
// Complete 00609a10, including its outer-cell behavior for points outside
// the configured bounds. Coordinates are relative to the query's cell.
function cellDistance(frame,dx,dy){let distance=0;if(dx<0){if(dx!==frame[8]){const delta=sub(frame[2],mul(f(dx+1),frame[4]));distance=mul(delta,delta);}}else if(dx>0&&dx!==-frame[0]){const delta=sub(mul(f(dx),frame[4]),frame[2]);distance=mul(delta,delta);}if(dy<0){if(dy!==frame[9]){const delta=sub(frame[3],mul(f(dy+1),frame[5]));distance=add(mul(delta,delta),distance);}}else if(dy>0&&dy!==-frame[1]){const delta=sub(mul(f(dy),frame[5]),frame[3]);distance=add(mul(delta,delta),distance);}return distance;}
function insertCell(scratch,key,cell,repair){let lo=0,hi=scratch.length;while(lo<hi){const middle=(lo+hi)>>>1;if(scratch[middle][0]<key)lo=middle+1;else hi=middle;}if(!repair&&lo<scratch.length&&scratch[lo][0]===key)return;scratch.splice(lo,0,[key,cell]);}
// Complete 0060e3d0 over explicit sorted cell vectors. Equal-distance
// suppression is preserved in compatibility mode; the default repair keeps
// those distinct cells, with the original first candidate processed first.
function addRing(index,frame,ring,scratch,repair){let found=false;for(let dy=Math.max(-ring,-frame[1]),lastY=Math.min(ring,index.height-1-frame[1]);dy<=lastY;dy++){const y=frame[1]+dy,step=ring===0?1:Math.abs(dy)===ring?1:ring*2,start=step===1?Math.max(-ring,-frame[0]):-ring,lastX=step===1?Math.min(ring,index.width-1-frame[0]):ring;for(let dx=start;dx<=lastX;dx+=step){const x=frame[0]+dx;if(x<0||x>=index.width)continue;const cell=y*index.width+x,paths=index.cells[cell];if(!Array.isArray(paths))throw Error('Original query cell vector required');if(paths.length){insertCell(scratch,ring===0?0:f(-cellDistance(frame,dx,dy)),cell,repair);found=true;}}}return found;}
// Shared original cell helpers also used by 0060e560's nearest-curve path.
export{frameFor as nativeGraphQueryCellFrame,addRing as nativeGraphQueryCellRing};
function pointAt(graph,id){const point=graph.nodePositions[id];if(!integer(id,0,graph.nodePositions.length-1)||!vector(point))throw Error('Original query point position required');return point;}
// Complete 006100c0 -> 0060e8b0. The original unused argument has no added
// meaning here. Optional scratch/trace arrays expose reference state for
// verification; normal callers reuse per-graph scratch without cloning it.
export function nativeGraphNearestPoint(graph,position,radius,options={}){
 const flag=options.indexFlag??1,repair=options.repairEqualCellDistances??true;if(!graph||!Array.isArray(graph.pointSlots)||!Array.isArray(graph.nodePositions)||graph.pointSlots.length>100000||!vector(position)||!Number.isFinite(radius)||!Number.isFinite(f(radius))||!integer(flag,0,0xffffffff)||typeof repair!=='boolean'||(options.trace!==undefined&&!Array.isArray(options.trace)))throw Error('Original nearest-point query state required');
 const point=position.map(f);let best=mul(f(radius),f(radius)),result=-1;if(options.trace)options.trace.length=0;
 const index=graph.spatial,indexed=!!(flag&255)&&!!index?.cells?.length;
 if(!indexed){for(let id=0;id<graph.pointSlots.length;id++){const slot=graph.pointSlots[id];if(!integer(slot,0,0xffffffff))throw Error('Original point slot word required');if(slot&1)continue;const value=pointAt(graph,id),x=sub(f(value[0]),point[0]),y=sub(f(value[1]),point[1]),z=sub(f(value[2]),point[2]),distance=add(add(mul(x,x),mul(y,y)),mul(z,z));if(distance<best){best=distance;result=id;}}return result;}
 validateNativeGraphSpatialIndex(index);if(!Array.isArray(graph.paths))throw Error('Original indexed query paths required');const frame=frameFor(index,point);let scratch=options.scratch??scratchByGraph.get(graph);if(scratch===undefined){scratch=[];scratchByGraph.set(graph,scratch);}if(!Array.isArray(scratch))throw Error('Original query scratch vector required');scratch.length=0;
 let ring=Math.max(0,frame[0]-index.width,-frame[0],frame[1]-index.height,-frame[1]);
 for(let guard=0;guard<1000000;guard++){
  if(!scratch.length){if(frame[0]-ring<0&&frame[0]+ring>=index.width&&frame[1]-ring<0&&frame[1]+ring>=index.height)return result;const found=addRing(index,frame,ring++,scratch,repair);if(!found)continue;}
  if(best<=f(-scratch.at(-1)[0]))return result;const cell=scratch.pop()[1];if(options.trace)options.trace.push(cell);
  for(const path of index.cells[cell]){if(!integer(path,0,graph.paths.length-1)||!Array.isArray(graph.paths[path]?.nodes)||graph.paths[path].nodes.length!==2)throw Error('Original query path endpoints required');for(const id of graph.paths[path].nodes){const value=pointAt(graph,id),x=sub(f(value[0]),point[0]),y=sub(f(value[1]),point[1]),z=sub(f(value[2]),point[2]),distance=add(add(mul(z,z),mul(y,y)),mul(x,x));if(distance<best){best=distance;result=id;}}}
 }
 throw Error('Original indexed point query exceeded browser guard');
}
