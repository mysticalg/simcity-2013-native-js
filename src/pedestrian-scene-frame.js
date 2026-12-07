import{nativeAssignSceneFrame,nativeDirectionSceneBasis,nativeRotateSceneFrame}from'./vehicle-scene-frame.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=(v,count)=>Array.isArray(v)&&v.length===count&&v.every(finite),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const halfword=n=>Number.isInteger(n)&&n>=0&&n<=0xffff,mul=(a,b)=>f(f(a)*f(b)),add=(a,b)=>f(f(a)+f(b));
const frameValid=frame=>frame&&halfword(frame.flags)&&halfword(frame.revision)&&vector(frame.position,3)&&finite(frame.scale)&&vector(frame.rotation,9);
const advance=frame=>{frame.revision=(frame.revision+1)&0xffff;};
// Current walker handler+124, 0073da40: ordinary existing actor/non-null
// appearance-frame path. The original scene loader supplies this appearance
// frame. Its actor+64 scale precedes translation and adds a distinct revision.
// Missing actors, null-frame defaults and special flag40000000's extra scene
// callback are explicit unsupported boundaries, never identity fallbacks.
export function nativePedestrianBuildSceneFrame(actor,common,appearanceFrame,frame,runtime){
 if(!word(actor?.flags)||(actor.flags&0x40000000)||!finite(actor.scale64)||!vector(common?.position,3)||!vector(common?.direction,3)||!frameValid(appearanceFrame)||!frameValid(frame)||!vector(runtime?.zeroDirectionReference,3))throw Error('Original ordinary pedestrian actor, appearance frame and walker runtime reference required');
 nativeAssignSceneFrame(frame,appearanceFrame);
 const d=common.direction.map(f),inverse=f(1/f(Math.sqrt(add(add(add(mul(d[0],d[0]),mul(d[1],d[1])),mul(d[2],d[2])),f(1e-8))))),direction=d.map(n=>mul(n,inverse));
 if(!direction.every((n,i)=>n===f(runtime.zeroDirectionReference[i])))nativeRotateSceneFrame(frame,nativeDirectionSceneBasis(direction));
 frame.scale=mul(actor.scale64,frame.scale);frame.position=frame.position.map(n=>mul(n,actor.scale64));frame.flags|=1;advance(frame);
 frame.position=frame.position.map((n,i)=>add(common.position[i],n));frame.flags|=4;advance(frame);return frame;
}

// Shared0083c260 traversal, using the walker's actual +124 owner above.
// These are existing native per-appearance lists; no actor/visibility entries
// or dormant defaults are generated.83c260 scratch globals are shared with cars.
export function nativePedestrianVisitSceneFrames(state){
 const{visibleIds,commonCount,getCommon,getActor,appearanceIndex,appearanceFrame,runtime,submit,afterSubmit}=state??{};
 if(!Array.isArray(visibleIds)||visibleIds.length>100000||!visibleIds.every(n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff)||!Number.isInteger(commonCount)||commonCount<0||commonCount>0x7fffffff||!Number.isInteger(appearanceIndex)||appearanceIndex<0||appearanceIndex>0x7fffffff||![getCommon,getActor,submit,afterSubmit].every(fn=>typeof fn==='function')||!frameValid(appearanceFrame)||!vector(runtime?.zeroDirectionReference,3)||!vector(runtime.sceneInitialPosition,3)||!vector(runtime.sceneInitialRotation,9))throw Error('Original visible pedestrian common/actor lists and scene callbacks required');
 const frame={flags:0,revision:0,position:runtime.sceneInitialPosition.map(f),scale:1,rotation:runtime.sceneInitialRotation.map(f)};let count=0;
 for(const id of visibleIds){
  if(id<0||id>=commonCount)continue;const common=getCommon(id);
  if(!Number.isInteger(common?.activeIndex)||!Number.isInteger(common.appearanceIndex))throw Error('Original pedestrian common registration fields required');
  if(common.activeIndex<0||common.appearanceIndex!==appearanceIndex)continue;
  nativePedestrianBuildSceneFrame(getActor(id),common,appearanceFrame,frame,runtime);submit(id,frame);afterSubmit(frame,appearanceFrame);count++;
 }
 return count;
}
