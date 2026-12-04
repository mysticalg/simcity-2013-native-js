import{nativeLaneParameterAt}from'./lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const dependencies=['routePathAt','pathLength','requiresCurveTransition','curveTransition','sampleTable','shiftRoute','enqueue'];
// Complete 0072acd0 control flow. Route lookup beyond the twelve cached rows,
// path lengths, curve transitions and queue effects remain explicit adapters.
export function nativeVehicleAdvanceFurther(state,currentPath,currentDirection,overflow,context){
 const agent=state?.agent,record=state?.record,outputs=state?.outputs;
 if(!agent||!record||!outputs||!integer(record.agentId,0,0x7fffffff)||typeof outputs.removeOld!=='boolean'||!integer(outputs.queueIdentity,-0x80000000,0x7fffffff)||!Array.isArray(agent.cachedRoute)||agent.cachedRoute.length!==12||!agent.cachedRoute.every(n=>integer(n,-32768,32767))||!integer(currentPath,0,16383)||![0,1].includes(currentDirection)||!finite(overflow)||overflow<0)throw Error('Invalid original further-travel state');
 if(!context||dependencies.some(name=>typeof context[name]!=='function'))throw Error('Original further-travel adapters required');
 let index=agent.cachedRoute.indexOf(currentPath*2|currentDirection)+1,previousPath=currentPath,previousDirection=currentDirection,remaining=f(overflow),iterations=0;
 while(remaining>0){
  if(++iterations>4096)throw Error('Original further-travel exceeds browser route budget');
  const encoded=context.routePathAt(agent,record.agentId,index);if(!integer(encoded,-0x80000000,0x7fffffff))throw Error('Missing original extended route path');
  if(encoded<0)return;
  const path=encoded>>1,direction=encoded&1,rawLength=context.pathLength(path);if(!finite(rawLength)||rawLength<0)throw Error('Invalid original path length');const length=f(rawLength);
  if(remaining<=length){
   const special=context.requiresCurveTransition(path);if(typeof special!=='boolean')throw Error('Invalid original curve-transition predicate');
   if(special){agent.entryParameter=direction;context.curveTransition(state,previousPath,previousDirection,remaining);return;}
   const next=nativeLaneParameterAt(context.sampleTable(path),remaining,direction);record.previousParameter=direction;record.nextParameter=next.parameter;
   context.shiftRoute(agent,record,path,direction);const inserted=context.enqueue(path,direction,record,agent);if(typeof inserted!=='boolean')throw Error('Invalid original queue-insertion adapter result');
   if(inserted){outputs.removeOld=true;outputs.queueIdentity=(path*2|direction);}return;
  }
  remaining=f(remaining-length);previousPath=path;previousDirection=direction;index++;
 }
}
