const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=(v,count)=>Array.isArray(v)&&v.length===count&&v.every(finite);
const uint16=n=>Number.isInteger(n)&&n>=0&&n<=0xffff;
const identity=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function validFrame(frame){return frame&&uint16(frame.flags)&&uint16(frame.revision)&&vector(frame.position,3)&&finite(frame.scale)&&vector(frame.rotation,9);}
const advance=frame=>{frame.revision=(frame.revision+1)&0xffff;};

// 004bb9d0: assignment increments the destination revision on a meaningful
// change; the source revision is never copied. Rotation is compared only if
// flag2 is set. Dormant rotation bytes still copy when another field differs.
function assign(frame,source){
 const different=frame.flags!==source.flags||frame.position.some((n,i)=>f(n)!==f(source.position[i]))||f(frame.scale)!==f(source.scale)||((frame.flags&2)!==0&&frame.rotation.some((n,i)=>f(n)!==f(source.rotation[i])));
 if(different){advance(frame);frame.flags=source.flags;frame.position=source.position.map(f);frame.scale=f(source.scale);frame.rotation=source.rotation.map(f);}
}

// 00a4adc0, including its actual vertical-direction branch. Rows are the
// original 3x3 storage, rather than Euler angles or a display-position offset.
function directionBasis(direction){
 const [x,y,z]=direction,length=f(Math.sqrt(add(mul(y,y),mul(f(-x),f(-x)))));
 if(length<=0)return [0,1,0,x,y,z,1,0,0];
 const inverse=f(1/length),a=mul(y,inverse),b=mul(f(-x),inverse),c=mul(inverse,0);
 return [a,b,c,x,y,z,sub(mul(z,b),mul(y,c)),sub(mul(x,c),mul(z,a)),sub(mul(y,a),mul(x,b))];
}
function multiplyRotation(left,right){
 return Array.from({length:9},(_,index)=>{const row=Math.floor(index/3)*3,column=index%3;return add(add(mul(left[row],right[column]),mul(left[row+1],right[column+3])),mul(left[row+2],right[column+6]));});
}
// 004a90a0, including its distinct translation accumulation order for x.
function rotate(frame,rotation){
 frame.rotation=frame.flags&2?multiplyRotation(frame.rotation,rotation):rotation.slice();frame.flags|=2;
 const [x,y,z]=frame.position;
 frame.position=[add(add(mul(rotation[3],y),mul(rotation[6],z)),mul(x,rotation[0])),add(add(mul(rotation[1],x),mul(rotation[4],y)),mul(rotation[7],z)),add(add(mul(rotation[2],x),mul(rotation[5],y)),mul(rotation[8],z))];advance(frame);
}
// Shared native primitives used by pedestrian73da40 as well as car721bc0.
export {assign as nativeAssignSceneFrame,directionBasis as nativeDirectionSceneBasis,rotate as nativeRotateSceneFrame};

// Complete ordinary-car branch of 00721bc0, the car handler's actual +124
// scene-frame producer. 0083c940 is a different display-position query.
// The caller supplies the existing output frame, real appearance frame and
// the actual read at00fe5ce8/ec/f0; no unrelated captured vector is substituted.
// A null appearance frame uses native defaults only when their values have
// explicitly been supplied from00e01068..88 and00fe5ce8..f0. 0068ae40 supplies
// a non-null appearance frame. Drone-specific roll/pitch remains unsupported.
export function nativeVehicleBuildSceneFrame(handlerIdentity,common,appearanceFrame,frame,runtime){
 if(!identity(handlerIdentity)||handlerIdentity===0xcad37bd0||!vector(common?.position,3)||!vector(common?.direction,3)||!validFrame(frame)||!vector(runtime?.zeroDirectionReference,3)||!(appearanceFrame===null||validFrame(appearanceFrame)))throw Error('Original ordinary-car scene frame and runtime reference required');
 if(appearanceFrame===null){
  if(!vector(runtime.defaultRotation,9))throw Error('Original null-frame runtime defaults required');
  frame.flags=0;frame.revision=0;frame.position=runtime.zeroDirectionReference.map(f);frame.scale=1;frame.rotation=runtime.defaultRotation.map(f);
 }else assign(frame,appearanceFrame);
 const d=common.direction.map(f),inverse=f(1/f(Math.sqrt(add(add(add(mul(d[0],d[0]),mul(d[1],d[1])),mul(d[2],d[2])),f(1e-8))))),direction=d.map(n=>mul(n,inverse));
 if(!direction.every((n,i)=>n===f(runtime.zeroDirectionReference[i])))rotate(frame,directionBasis(direction));
 frame.position=frame.position.map((n,i)=>add(n,f(common.position[i])));frame.flags|=4;advance(frame);
 return frame;
}

// 0083c260 (+48): visits the existing per-appearance list, rejects invalid or
// inactive common records, calls the real +124 frame owner, then submits.
// A single scratch frame is reused exactly as the native stack frame is.
// afterSubmit supplies the original638350/6ffd80 notification interface.
// This creates no actors and assumes no missing visibility/appearance list.
export function nativeVehicleVisitSceneFrames(state){
 const {handlerIdentity,visibleIds,commonCount,getCommon,appearanceIndex,appearanceFrame,runtime,submit,afterSubmit}=state??{};
 if(!identity(handlerIdentity)||handlerIdentity===0xcad37bd0||!Array.isArray(visibleIds)||visibleIds.length>100000||!visibleIds.every(n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff)||!Number.isInteger(commonCount)||commonCount<0||commonCount>0x7fffffff||!Number.isInteger(appearanceIndex)||appearanceIndex<0||appearanceIndex>0x7fffffff||typeof getCommon!=='function'||typeof submit!=='function'||typeof afterSubmit!=='function'||!validFrame(appearanceFrame)||!vector(runtime?.zeroDirectionReference,3)||!vector(runtime.sceneInitialPosition,3)||!vector(runtime.sceneInitialRotation,9))throw Error('Original visible common-record list and scene callbacks required');
 // These globals are read by83c260, separately from721bc0's null-input path.
 const frame={flags:0,revision:0,position:runtime.sceneInitialPosition.map(f),scale:1,rotation:runtime.sceneInitialRotation.map(f)};
 let count=0;
 for(const id of visibleIds){
  if(id<0||id>=commonCount)continue;
  const common=getCommon(id);
  if(!Number.isInteger(common?.activeIndex)||!Number.isInteger(common?.appearanceIndex))throw Error('Original common record registration fields required');
  if(common.activeIndex<0||common.appearanceIndex!==appearanceIndex)continue;
  nativeVehicleBuildSceneFrame(handlerIdentity,common,appearanceFrame,frame,runtime);submit(id,frame);afterSubmit(frame,appearanceFrame);count++;
 }
 return count;
}
