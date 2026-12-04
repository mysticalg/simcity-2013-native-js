import{nativeLaneAdvance}from'./lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const dependencies=['sampleTable','releaseCurve','chooseLane','shiftRoute','advanceFurther','getCommon','exitSpecial','initRoute','enqueue'];
// Complete 0072e4e0 control/state flow. The caller owns these records and must
// supply the actual route, queue and scene adapters; none are silently stubbed.
export function nativeVehicleRoadHandoff(state,context){
 const agent=state?.agent,record=state?.record,outputs=state?.outputs;
 if(!agent||!record||!outputs||!integer(agent.flags,0,0xffffffff)||!integer(agent.cachedPath,0,32767)||!integer(agent.lane,-128,127)||!finite(agent.entryParameter)||!finite(agent.laneBias)||typeof agent.routeDataPresent!=='boolean'||!integer(record.agentId,0,0x7fffffff)||!['previousParameter','nextParameter','previousLane','nextLane'].every(key=>finite(record[key]))||!finite(state.overflow)||state.overflow<0||typeof outputs.removeOld!=='boolean'||!integer(outputs.queueIdentity,-0x80000000,0x7fffffff)||!finite(outputs.nextParameter))throw Error('Invalid original road handoff state');
 if(!context||dependencies.some(name=>typeof context[name]!=='function'))throw Error('Original road handoff adapters required');
 if(agent.flags&(1<<10)){context.releaseCurve(agent);agent.flags=(agent.flags&0xffffcfff)>>>0;agent.angle194=0;}
 if(!integer(agent.cachedPath,0,32767))throw Error('Missing original incoming path');
 const direction=agent.cachedPath&1,path=agent.cachedPath>>1,next=nativeLaneAdvance(context.sampleTable(path),{parameter:agent.entryParameter,direction,travel:state.overflow});
 outputs.nextParameter=next.parameter;
 let lane=agent.lane;
 if(!(agent.flags&(1<<17))){lane=context.chooseLane(agent,record.agentId,0);if(!integer(lane,0,3))throw Error('Invalid original lane-choice adapter result');agent.lanePrevious=agent.laneTarget=agent.lane=lane;}
 record.previousLane=record.nextLane=f(f(agent.laneBias)+f(lane));
 if(next.overflow>0){context.shiftRoute(agent,record,path,direction);context.advanceFurther(state,path,direction,next.overflow);agent.flags=(agent.flags&0xfefdfbff)>>>0;return;}
 record.previousParameter=direction;record.nextParameter=outputs.nextParameter;
 const common=context.getCommon(record.agentId);if(!common)throw Error('Missing original common agent record');
 if(agent.flags&(1<<17)){context.exitSpecial(agent,common);context.initRoute(agent,common,record,path,direction,1);}
 else if(!agent.routeDataPresent)context.initRoute(agent,common,record,path,direction,1);
 else context.shiftRoute(agent,record,path,direction);
 const inserted=context.enqueue(path,direction,record,agent);if(typeof inserted!=='boolean')throw Error('Invalid original queue-insertion adapter result');
 if(inserted){outputs.removeOld=true;outputs.queueIdentity=(path*2|direction);}
 agent.flags=(agent.flags&0xfefdfbff)>>>0;
}
