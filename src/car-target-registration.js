import {nativeGraphNearestCurve} from './graph-nearest-curve.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeRegisterRouteTarget} from './route-target-registration.js';

const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=value=>Array.isArray(value)&&value.length===3&&value.every(finite);
// 0070ef90 initializes the route context's+84 field from00d2af54.
export const nativeCarTargetSearchRadius=30;

// Complete0071ea60. The caller owns the actual target point record (including
// its reservation counter), context and graph. A successful source query
// determines the road and side before the genuine directional registration.
export function nativeRegisterCarRoadTarget(state,key,amount,record,context,providers){
 if(!state?.roadGraph||!vector(record?.position)||!finite(context?.targetRadius84)||context.targetRadius84<0||
  !Array.isArray(context.allowedKinds)||context.allowedKinds.length!==8||
  !Number.isInteger(key)||key<0||key>0xffffffff||!Number.isInteger(amount)||amount< -0x80000000||amount>0x7fffffff)
  throw Error('Original car target point, route context and city road graph required');
 const hit=providers?.nearestCurve
  ?providers.nearestCurve(record.position,context.targetRadius84,context.allowedKinds)
  :nativeGraphNearestCurve(state.roadGraph,record.position,context.targetRadius84,context.allowedKinds,{indexFlag:1});
 if(hit===null)return false;
 if(!Number.isInteger(hit?.segmentIndex)||hit.segmentIndex<0||!finite(hit.parameter))throw Error('Original target road projection result required');
 record.path=hit.segmentIndex<<16>>16;
 const curve=providers?.pathCurve?providers.pathCurve(hit.segmentIndex):nativeGraphPathCurve(state.roadGraph,hit.segmentIndex);
 const sample=nativeVehicleCurvePoseSample(curve,hit.parameter),[dx,dy]=sample.direction;
 const perpendicular=[dy,f(-dx),0],epsilon=f(1e-8);
 const inverse=f(1/f(Math.sqrt(add(add(mul(perpendicular[0],perpendicular[0]),mul(perpendicular[1],perpendicular[1])),epsilon))));
 const offset=record.position.map((n,axis)=>f(f(n)-sample.position[axis]));
 const magnitude=f(1/f(Math.sqrt(add(add(add(mul(offset[2],offset[2]),mul(offset[1],offset[1])),mul(offset[0],offset[0])),epsilon))));
 const dot=add(add(mul(mul(offset[2],magnitude),mul(inverse,0)),mul(mul(offset[1],magnitude),mul(inverse,perpendicular[1]))),mul(mul(magnitude,offset[0]),mul(inverse,perpendicular[0])));
 record.directionByte=dot>0?0:1;
 nativeRegisterRouteTarget(context,hit.segmentIndex,record.directionByte,hit.parameter,key,amount,providers);
 return true;
}
