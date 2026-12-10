import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original junction entry owner required: '+key);return p[key](...args);};
function encoded(actor,index){const n=actor.rows?.[index]?.[0];if(!Number.isInteger(n)||n< -32768||n>32767)throw Error('Original junction entry stored route word required');return n;}

//Complete00731EC0's ordinary temporary-curve branch. The actual special-node
//path registry establishes this branch, rather than a guessed graph degree.
//Secondary rows deliberately store curve parameter in word0 and direction
//in word1. They are not ordinary public-road previous/next parameter rows.
export function nativeCarEnterJunctionCurve(state,{record,actor,common,outputs},path,direction,overflow,p){
 if(!word(actor?.flags)||!signed(path)||path<0||![0,1].includes(direction)||!finite(overflow)||!record||!signed(record.agentId)||record.agentId<0||!finite(outputs?.nextParameter)||typeof outputs.removeOld!=='boolean'||!signed(outputs.queueIdentity)||!finite(actor.field17c))throw Error('Original junction entry actor, cursor and outputs required');
 const next=encoded(actor,1),nextPath=next>>1,nextDirection=next&1;
 actor.flags=(actor.flags&0xfefffdff)>>>0;
 if(call(p,'hasSpecialNodePath',nextPath))throw Error('Original registered special-node path entry is not yet integrated');
 actor.flags=(actor.flags|0x400)>>>0;
 record.previousParameter=direction===0?1:0;record.nextParameter=direction===0?0:1;
 call(p,'acquireReservations',actor,common,record.agentId,actor.field17c,nextPath,nextDirection);
 const lane=actor.laneBytes?.[2]<<24>>24,boundary=state?.laneIntervals?.[path]?.[direction===0?'maximum':'minimum']?.[lane];
 if(!finite(boundary))throw Error('Original junction entry lane boundary required');
 const samples=state.primary?.[path]?.samples;
 const distance=f(nativeLaneDistanceAt(samples,outputs.nextParameter,direction)-nativeLaneDistanceAt(samples,boundary,direction)+f(overflow));
 const moved=nativeLaneParameterAt(actor.curveSamples,distance,0);outputs.nextParameter=moved.parameter;
 if(moved.overflow>0){call(p,'exitCurve',{agent:actor,record,common,outputs,overflow:moved.overflow});return;}
 actor.field178=moved.parameter;record.previousParameter=moved.parameter;record.nextParameter=direction;
 const inserted=call(p,'enqueueSecondary',path,direction,record,actor);
 if(typeof inserted!=='boolean')throw Error('Original secondary queue insertion result required');
 if(inserted){outputs.removeOld=true;outputs.queueIdentity=encoded(actor,0);}
}
