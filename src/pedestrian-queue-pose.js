import{nativePedestrianCurveSample}from'./pedestrian-curve.js';
import{pedestrianPoseTangentAxis,pedestrianPoseFallbackTangent,pedestrianSceneZeroReference}from'./pedestrian-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=(value,size=3)=>Array.isArray(value)&&value.length===size&&value.every(finite),EPS=f(1e-8);
export const nativePedestrianPoseRuntime=Object.freeze({tangentAxis:pedestrianPoseTangentAxis,fallbackTangent:pedestrianPoseFallbackTangent,zeroReference:pedestrianSceneZeroReference});
function normalized(delta,order){const squares=delta.map(n=>mul(n,n)),inverse=f(1/f(Math.sqrt(add(add(add(squares[order[0]],squares[order[1]]),squares[order[2]]),EPS))));return delta.map(n=>mul(n,inverse));}
//Complete73a9e0. Real stop-target records are used only when the actor
//actually references one; no generated destination/heading is substituted.
export function nativePedestrianPoseDirection(actor,common,position,tangent,sign,targets){
 if(!signed(actor?.field150)||!signed(actor.field130)||!vector(common?.position)||!vector(position)||!vector(tangent)||!signed(sign))throw Error('Original pedestrian pose-direction fields required');
 if(actor.field150>=0){const target=targets?.[actor.field150];if(!target||!signed(target.mode)||!vector(target.position))throw Error('Original pedestrian stop-target record required');if(target.mode===0)return normalized(target.position.map((n,i)=>sub(n,position[i])),[2,1,0]);}
 if(actor.field130===2)return normalized(position.map((n,i)=>sub(n,common.position[i])),[2,0,1]);
 return tangent.map(n=>mul(n,f(sign)));
}
function transformedPoint(point,frame){
 let p=point;
 if(frame.flags&2){const m=frame.axes.map(f),[x,y,z]=p;p=[add(add(mul(m[3],y),mul(m[6],z)),mul(m[0],x)),add(add(mul(m[1],x),mul(m[4],y)),mul(m[7],z)),add(add(mul(m[2],x),mul(m[5],y)),mul(m[8],z))];}
 return p.map((n,i)=>add(frame.position[i],mul(n,frame.scale)));
}
//Complete741e40 on an existing valid common/actor/queue record. Actual
//73fb50 width and73fc40 offset results are explicit path-owner bindings.
//The unit frame is resolved from the actor's original source reference by
//the caller. null means that native lookup failed; it uses captured globals.
export function nativeCommitPedestrianQueuePose(common,actor,record,controls,direction,{width,offset,targets,unitFrame,runtime=nativePedestrianPoseRuntime}={}){
 if(!signed(record?.agentId))throw Error('Original pedestrian queue identity required');if(record.agentId<0)return false;
 if(!word(actor?.flags)||!signed(actor.field134)||!vector(common?.position)||!vector(common.direction)||![0,1].includes(direction)||!finite(record.nextParameter)||!finite(record.nextLane)||!finite(width)||!finite(offset)||!vector(runtime?.tangentAxis)||!vector(runtime.fallbackTangent)||!vector(runtime.zeroReference))throw Error('Original pedestrian queue pose and path dimensions required');
 const privatePath=!!(actor.flags&0x5000000);
 if(privatePath&&unitFrame!==null&&(!word(unitFrame?.flags)||!finite(unitFrame.scale)||!vector(unitFrame.position)||!vector(unitFrame.axes,9)))throw Error('Original pedestrian private unit frame or explicit missing unit required');
 const sample=nativePedestrianCurveSample(controls,record.nextParameter);let point=sample.point,tangent=sample.derivative;
 const normal=normalized(tangent,[1,2,0]),dot=add(add(mul(normal[2],runtime.tangentAxis[2]),mul(normal[1],runtime.tangentAxis[1])),mul(normal[0],runtime.tangentAxis[0]));
 if(dot>f(.999))tangent=runtime.fallbackTangent.map(f);
 const negativeX=f(-tangent[0]),inverse=f(1/f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(tangent[1],tangent[1])),EPS)))),lateral=[mul(tangent[1],inverse),mul(negativeX,inverse),mul(inverse,0)],sign=direction===0?1:-1;
 const distance=mul(add(mul(record.nextLane,width),f(offset)),f(Math.imul(actor.field134,sign)));
 point=point.map((n,i)=>add(mul(lateral[i],distance),n));
 let heading=nativePedestrianPoseDirection(actor,common,point,tangent,sign,targets);
 if(privatePath){
  if(unitFrame===null){point=runtime.zeroReference.map(f);heading=runtime.zeroReference.map(f);}
  else{point=transformedPoint(point,unitFrame);if(unitFrame.flags&2){const m=unitFrame.axes.map(f),[x,y,z]=heading;heading=[0,1,2].map(i=>add(add(mul(m[i+6],z),mul(m[i+3],y)),mul(m[i],x)));}}
 }
 for(let i=0;i<3;i++){common.position[i]=point[i];common.direction[i]=heading[i];}
 record.previousParameter=f(record.nextParameter);record.previousLane=f(record.nextLane);return true;
}
