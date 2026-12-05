import{nativeGraphNearestPoint}from'./graph-nearest-point.js';
import{nativeGraphCurveSearchScratch}from'./graph-nearest-curve.js';
import{nativeGraphAddPoints}from'./graph-point-creation.js';
import{nativeRoadProjectEndpoint}from'./road-endpoint-projection.js';
const f=Math.fround,scratchByGraph=new WeakMap(),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),identity=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
// Complete 008497d0 control. A null graph uses the manager's original
// graph/add-points interfaces; an explicit graph uses 006113f0 directly.
// 00824080 is still a required split transaction, never a guessed point.
// suppressNewPoint affects only unattached point creation, not splitting.
export function nativeRoadResolveEndpoint(manager,graph,position,settings,suppressNewPoint,options={}){
 if(!Array.isArray(position)||position.length!==3||!position.every(finite)||!finite(settings?.radius8)||!finite(settings?.height20)||!Number.isInteger(suppressNewPoint)||suppressNewPoint<0||suppressNewPoint>255)throw Error('Original endpoint admission inputs required');
 const explicitGraph=graph!==null;if(!explicitGraph){if(typeof manager?.getGraph!=='function')throw Error('Original road manager graph provider required');graph=manager.getGraph();}if(!graph||typeof graph!=='object')throw Error('Original endpoint graph required');
 const point=position.map(f),radius=f(settings.radius8),height=f(settings.height20),initialRadius=f(radius+height);if(!finite(initialRadius))throw Error('Original endpoint query radius exceeds browser guard');let scratch=options.searchScratch??scratchByGraph.get(graph);if(scratch===undefined){scratch=nativeGraphCurveSearchScratch();scratchByGraph.set(graph,scratch);}if(!Array.isArray(scratch?.cells))throw Error('Original endpoint search scratch required');
 const nearest=(at,r)=>nativeGraphNearestPoint(graph,at,r,{indexFlag:1,repairEqualCellDistances:options.repairEqualCellDistances,scratch:scratch.cells});
 let node=nearest(point,initialRadius);
 if(node>=0){const p=graph.nodePositions[node],x=f(point[0]-f(p[0])),y=f(point[1]-f(p[1])),square=f(f(x*x)+f(y*y));if(square<=f(radius*radius)&&Math.abs(f(point[2]-f(p[2])))<=height)return node;}
 const hit=nativeRoadProjectEndpoint(graph,point,settings,{...options,providers:manager,searchScratch:scratch});
 if(hit===null){if(suppressNewPoint!==0)return-1;if(explicitGraph)return nativeGraphAddPoints(graph,[point])[0];if(typeof manager?.addPoints!=='function')throw Error('Original road manager point creation provider required');const ids=manager.addPoints([point]);if(!Array.isArray(ids)||ids.length!==1||!identity(ids[0]))throw Error('Original manager point output required');return ids[0];}
 if(hit.point>=0)return hit.point;node=nearest(hit.position,radius);if(node>=0)return node;
 if(typeof manager?.splitPath!=='function')throw Error('Original 00824080 road split transaction required');node=manager.splitPath(explicitGraph?graph:null,hit.segmentIndex,hit.parameter);if(!identity(node))throw Error('Original split point output required');return node;
}
