import{nativeVehicleRouteRandomInteger,nativeVehicleRouteRandomFraction}from'./vehicle-route-random.js';
import{nativeVehicleCurvePoseSample}from'./vehicle-pose-commit.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite),add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b);
//Complete738210. A stale transaction returns the originalD852BC=.5 before
//any road RNG draws. Valid entries draw the actual style lane index then
//jitter within that lane, retaining the x87 expression until caller Float.
export function nativePedestrianInitialPublicLane(style,id,laneRandom,p){
 if(!word(id)||id>0x7fffffff||!word(style?.count)||!finite(style.variation)||typeof p?.transactionReference!=='function'||typeof p.resolveTransactionReference!=='function')throw Error('Original pedestrian entry style, transaction and road RNG required');
 const reference=p.transactionReference(id);if(p.resolveTransactionReference(reference)!==id)return .5;
 const index=nativeVehicleRouteRandomInteger(laneRandom,style.count),variation=f(style.variation),rest=f(1-variation),fraction=nativeVehicleRouteRandomFraction(laneRandom);
 return index+(fraction*((variation+1)-rest)+rest)*.5;
}
//Complete83BBD0 direction-by-position. The true handler handedness byte is
//explicit; it changes the comparison rather than a guessed sidewalk lane.
export function nativePedestrianEntrySide(common,curve,parameter,leftHandTraffic){
 if(!vector(common?.position)||!finite(parameter)||typeof leftHandTraffic!=='boolean')throw Error('Original pedestrian common pose/curve and handedness required');const sample=nativeVehicleCurvePoseSample(curve,parameter),[dx,dy]=sample.direction,negativeX=f(-dx),inverse=f(1/f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(dy,dy)),f(1e-8))))),offset=common.position.map((n,i)=>f(f(n)-sample.position[i])),magnitude=f(1/f(Math.sqrt(add(add(add(mul(offset[2],offset[2]),mul(offset[1],offset[1])),mul(offset[0],offset[0])),f(1e-8)))));
 const dot=add(add(mul(mul(offset[2],magnitude),mul(inverse,0)),mul(mul(offset[1],magnitude),mul(inverse,negativeX))),mul(mul(magnitude,offset[0]),mul(inverse,dy)));
 return leftHandTraffic?Number(dot>0):Number(dot<=0);
}
