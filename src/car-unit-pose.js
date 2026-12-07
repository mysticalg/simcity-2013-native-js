import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);

// Complete 00721860. Position and direction have different SSE sum orders.
// Reverse mode flips the lateral frame, but the stored initial direction is
// the original forward derivative. Unit scale applies only to position.
export function nativeCarCommitAttachedPose(state,actor,common,id,mode,kind,providers){
 if(!word(actor?.flags)||!signed(id)||id<0||!signed(mode)||!word(kind))throw Error('Original attached car pose arguments required');
 if(actor.flags&0x04000000)return;
 if(!word(state?.identity30)||typeof state.leftHandTraffic!=='boolean'||!vector(common?.position)||!vector(common.direction)||typeof providers?.unitForReference!=='function')throw Error('Original attached car pose state and unit resolver required');
 const sample=nativeVehicleCurvePoseSample(actor.curve,f(mode));
 for(let axis=0;axis<3;axis++)common.direction[axis]=sample.direction[axis];
 const lateralDirection=mode===1?sample.direction.map(n=>mul(n,-1)):sample.direction;
 const negativeX=f(-lateralDirection[0]),y=lateralDirection[1],inverse=f(1/f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(y,y)),f(1e-8)))));
 let position=sample.position;
 if(kind===0x5dfe4d8c){
  if(!Number.isInteger(actor.connectionType1cc)||actor.connectionType1cc< -32768||actor.connectionType1cc>32767||!Array.isArray(state.roadStyles)||!signed(state.roadStyles[actor.connectionType1cc]?.laneCount))throw Error('Original attached pose connection style required');
  const style=state.roadStyles[actor.connectionType1cc];
  if(style.laneCount!==0){
   if(!finite(style.width)||!finite(style.offset))throw Error('Original attached pose lane width/offset required');
   actor.laneBias=f(.5);
   const lane=mul(add(mul(f(style.width),f(.5)),f(style.offset)),state.leftHandTraffic?-1:1);
   position=[add(mul(mul(y,inverse),lane),position[0]),add(position[1],mul(mul(negativeX,inverse),lane)),add(mul(mul(inverse,0),lane),position[2])];
  }
 }
 if(!Array.isArray(actor.sourceReference)||actor.sourceReference.length!==2||!actor.sourceReference.every(word))throw Error('Original attached pose unit reference required');
 const unit=providers.unitForReference(actor.sourceReference),frame=unit?.frame;
 if(!word(frame?.flags)||!finite(frame.scale)||!vector(frame.position)||!Array.isArray(frame.axes)||frame.axes.length!==9||!frame.axes.every(finite))throw Error('Original attached pose unit frame required');
 const matrix=frame.axes.map(f),[x,yPosition,z]=position;
 if(frame.flags&2){
  position=[add(add(mul(matrix[3],yPosition),mul(matrix[0],x)),mul(matrix[6],z)),add(add(mul(matrix[1],x),mul(matrix[7],z)),mul(matrix[4],yPosition)),add(add(mul(matrix[2],x),mul(matrix[8],z)),mul(matrix[5],yPosition))];
  const [dx,dy,dz]=common.direction;
  common.direction[0]=add(add(mul(dx,matrix[0]),mul(dy,matrix[3])),mul(dz,matrix[6]));
  common.direction[1]=add(add(mul(dx,matrix[1]),mul(dy,matrix[4])),mul(dz,matrix[7]));
  common.direction[2]=add(add(mul(dx,matrix[2]),mul(dy,matrix[5])),mul(dz,matrix[8]));
 }
 for(let axis=0;axis<3;axis++)common.position[axis]=add(mul(f(frame.scale),position[axis]),f(frame.position[axis]));
 // Original read-only 00d26b08, only for this exact alternate handler.
 if(state.identity30===0xcad37bd0)common.position[2]=add(common.position[2],12);
}
