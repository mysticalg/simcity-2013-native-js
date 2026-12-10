import{nativeGraphNearestCurve}from'./graph-nearest-curve.js';
import{nativeGraphPathCurve}from'./graph-construction.js';
import{nativeVehicleCurvePoseSample}from'./vehicle-pose-commit.js';
import{nativeRegisterPedestrianRouteTarget}from'./pedestrian-point-routing.js';
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
//Complete83DE20, the real walker+C4 target projection. Registration happens
//before the lateral-side calculation and uses the POINT context's target
//table; the resulting byte does not select a Vehicle directional route row.
export function nativeRegisterPedestrianRoadTarget(state,key,amount,record,context,p){
 if(!state?.roadGraph||!Number.isInteger(state.identity30)||state.identity30<0||state.identity30>0xffffffff||!vector(record?.position)||!finite(context?.targetRadius84)||!Array.isArray(context.allowedKinds)||context.allowedKinds.length!==8||!Number.isInteger(key)||key<0||key>0xffffffff||!Number.isInteger(amount)||amount< -0x80000000||amount>0x7fffffff)throw Error('Original pedestrian target, handler and POINT context required');
 const mask=state.identity30===0?Array(8).fill(0):context.allowedKinds;
 const hit=p?.nearestCurve?p.nearestCurve(record.position,context.targetRadius84,mask):nativeGraphNearestCurve(state.roadGraph,record.position,context.targetRadius84,mask,{indexFlag:1});if(hit===null)return false;
 if(!Number.isInteger(hit?.segmentIndex)||hit.segmentIndex<0||!finite(hit.parameter))throw Error('Original pedestrian road target projection required');
 if(p?.registerTarget!==undefined){if(typeof p.registerTarget!=='function')throw Error('Original pedestrian target registration owner required');p.registerTarget(hit.segmentIndex,hit.parameter,key,amount);}else nativeRegisterPedestrianRouteTarget(context,hit.segmentIndex,hit.parameter,key,amount);
 record.path=hit.segmentIndex<<16>>16;
 const curve=p?.pathCurve?p.pathCurve(hit.segmentIndex):nativeGraphPathCurve(state.roadGraph,hit.segmentIndex),sample=nativeVehicleCurvePoseSample(curve,hit.parameter),[dx,dy]=sample.direction;
 const perpendicular=[dy,f(-dx),0],epsilon=f(1e-8),inverse=f(1/f(Math.sqrt(add(add(mul(perpendicular[0],perpendicular[0]),mul(perpendicular[1],perpendicular[1])),epsilon))));
 const offset=record.position.map((n,axis)=>f(f(n)-sample.position[axis])),magnitude=f(1/f(Math.sqrt(add(add(add(mul(offset[2],offset[2]),mul(offset[1],offset[1])),mul(offset[0],offset[0])),epsilon))));
 const dot=add(add(mul(mul(offset[2],magnitude),mul(inverse,0)),mul(mul(offset[1],magnitude),mul(inverse,perpendicular[1]))),mul(mul(magnitude,offset[0]),mul(inverse,perpendicular[0])));
 record.directionByte=dot>0?0:1;record.parameter=f(hit.parameter);return true;
}
