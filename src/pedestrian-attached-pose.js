import{nativePedestrianUnitPathCurve}from'./pedestrian-unit-attachment.js';
import{nativePedestrianCurveSample}from'./pedestrian-curve.js';
import{pedestrianSceneZeroReference}from'./pedestrian-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),mul=(a,b)=>f(a*b),add=(a,b)=>f(a+b),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=(v,size=3)=>Array.isArray(v)&&v.length===size&&v.every(finite);
//73fcb0's directional first/last match. Existing canonical raw queues are
//not copied, compacted or replaced during initial attached-pose lookup.
export function nativeFindPedestrianAttachedRecord(source,common,id){
 if(!Number.isInteger(common?.queueIdentity)||common.queueIdentity<0||!Number.isInteger(id)||id<0||!Array.isArray(source?.pathRows))throw Error('Original attached pedestrian queue identity/source required');
 const path=common.queueIdentity>>1,direction=common.queueIdentity&1,queue=source.pathRows[path]?.queues?.[direction];if(!Array.isArray(queue)||queue.length>100000||queue.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)))throw Error('Original attached pedestrian directional queue required');
 if(direction===0){for(let i=queue.length-1;i>=0;i--)if((queue[i]?.[4]|0)===id)return queue[i];}
 else for(let i=0;i<queue.length;i++)if((queue[i]?.[4]|0)===id)return queue[i];
 return null;
}
//Complete741ce0 numeric pose path. This uses its x87 lateral-distance store,
//not741e40's separately rounded SSE distance or vertical-tangent fallback.
export function nativePedestrianAttachedLocalPose(graph,path,actor,direction,parameter,lateral,{width,offset}={}){
 if(![0,1].includes(direction)||!Number.isInteger(actor?.field134)||actor.field134< -0x80000000||actor.field134>0x7fffffff||!finite(parameter)||!finite(lateral)||![width,offset].every(finite))throw Error('Original attached pedestrian local pose fields required');
 const curve=nativePedestrianUnitPathCurve(graph,path),sample=nativePedestrianCurveSample(curve,parameter),[x,y]=sample.derivative,negativeX=f(-x),inverse=f(1/f(Math.sqrt(add(add(mul(y,y),mul(negativeX,negativeX)),f(1e-8))))),perpendicular=[mul(y,inverse),mul(negativeX,inverse),mul(inverse,0)],side=Math.imul(direction===0?1:-1,actor.field134),distance=f((f(width)*f(lateral)+f(offset))*side);
 return {position:sample.point.map((n,i)=>add(mul(perpendicular[i],distance),n)),direction:sample.derivative};
}
//742420 initial private pose. It deliberately retains741ce0's raw tangent;
//the later741e40 queue commit owns its own signed/target-aware heading.
export function nativeCommitAttachedPedestrianPose(common,actor,record,graph,direction,{width,offset,unitFrame,zeroReference=pedestrianSceneZeroReference}={}){
 if(record===null)return false;
 if(!vector(common?.position)||!vector(common.direction)||!Number.isInteger(common.queueIdentity)||common.queueIdentity<0||common.queueIdentity>0x7fffffff||!finite(record?.nextParameter)||!finite(record.nextLane)||!vector(zeroReference))throw Error('Original attached pedestrian common/record fields required');
 let{position, direction:heading}=nativePedestrianAttachedLocalPose(graph,common.queueIdentity>>1,actor,direction,record.nextParameter,record.nextLane,{width,offset});
 if(unitFrame===null){position=zeroReference.map(f);heading=zeroReference.map(f);}
 else{
  if(!word(unitFrame?.flags)||!finite(unitFrame.scale)||!vector(unitFrame.position)||!vector(unitFrame.axes,9))throw Error('Original attached pedestrian Unit frame required');
  if(unitFrame.flags&2){const m=unitFrame.axes.map(f),rotate=([x,y,z])=>[add(add(mul(m[3],y),mul(m[6],z)),mul(m[0],x)),add(add(mul(m[1],x),mul(m[4],y)),mul(m[7],z)),add(add(mul(m[2],x),mul(m[5],y)),mul(m[8],z))];position=rotate(position);heading=rotate(heading);}
  position=position.map((n,i)=>add(unitFrame.position[i],mul(unitFrame.scale,n)));
 }
 for(let i=0;i<3;i++){common.position[i]=position[i];common.direction[i]=heading[i];}return true;
}
