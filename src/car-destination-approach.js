import {nativeCarAttachToSource} from './car-source-attachment.js';
import {nativeAttemptCarArrival} from './car-arrival.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeLaneCurveSamples,nativeLaneParameterAt} from './lane-distance.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original destination approach consumer required: '+key);return p[key](...args);};
// Whole 007221d0 on non-drone handlers. It can deliver directly (flag19),
// or attach the actual target unit's private geometry and build its incoming
// world curve. Target/unit ownership and arrival retain their native owners.
export function nativeCarDestinationApproach(state,actor,record,common,travel,output,p){
 if(!Array.isArray(actor?.reservations)||!word(actor.flags)||!word(state?.identity30)||!finite(travel)||!finite(actor.stopDistance174)||!output)throw Error('Original destination approach state required');
 if(actor.reservations.length===0)return;
 if(actor.flags&0x100000){if((state.identity30===0x6afe622f?50:10)<sub(actor.stopDistance174,travel))return;actor.flags=(actor.flags&0xffefffff)>>>0;}
 else if(f(travel)<=f(actor.stopDistance174))return;
 const key=actor.reservations[0]?.key;if(!word(key))throw Error('Original destination reservation key required');
 if(actor.flags&0x80000){
  const target=call(p,'reservationTarget',key);
  if(target?.sinkIndex!==-1){const arrived=p?.attemptArrival!==undefined?call(p,'attemptArrival',actor,common,record.agentId):nativeAttemptCarArrival(actor,common,record.agentId,p);if(typeof arrived!=='boolean')throw Error('Original direct arrival result required');if(arrived){output.removeOld=true;return;}}
  actor.flags=(actor.flags&0xfff7ffff)>>>0;return;
 }
 if(actor.flags&0x400){actor.flags=(actor.flags&0xfffffbff)>>>0;call(p,'releaseCurve',actor);}
 const target=call(p,'reservationTarget',key);if(!Number.isInteger(target?.unitIndex))throw Error('Original approach target unit required');
 const attached=p?.attachTarget!==undefined?call(p,'attachTarget',actor,common,record,target.unitIndex,key):nativeCarAttachToSource(common,record.agentId,target.unitIndex,key,0,false,true,p);
 if(typeof attached!=='boolean')throw Error('Original target attachment result required');if(!attached)return;
 actor.flags=(actor.flags|0x400000)>>>0;
 if(state.identity30===0xcad37bd0)throw Error('Original drone destination approach required');
 if(typeof state.leftHandTraffic!=='boolean'||!vector(common?.position)||!vector(common.direction))throw Error('Original incoming world pose required');
 const origin=common.position.map(f),heading=common.direction.map(f),sample=nativeVehicleCurvePoseSample(actor.curve,0),direction=sample.direction;
 const negativeX=f(-direction[0]),inverse=f(1/f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(direction[1],direction[1])),f(1e-8)))));
 const style=state.roadStyles?.[actor.connectionType1cc];if(!Number.isInteger(style?.laneCount))throw Error('Original private path connection style required');
 let point=sample.position;
 if(style.laneCount!==0){if(!finite(style.width)||!finite(style.offset))throw Error('Original private path lane offset required');const lateral=mul(add(mul(style.width,.5),style.offset),state.leftHandTraffic?-1:1);point=[add(mul(mul(direction[1],inverse),lateral),point[0]),add(mul(mul(negativeX,inverse),lateral),point[1]),add(mul(mul(inverse,0),lateral),point[2])];}
 const unit=call(p,'unitForIndex',target.unitIndex),frame=unit?.frame;
 if(!word(frame?.flags)||!vector(frame.position)||!finite(frame.scale)||!Array.isArray(frame.axes)||frame.axes.length!==9||!frame.axes.every(finite))throw Error('Original target unit frame required');
 const m=frame.axes.map(f);let endDirection=direction;
 if(frame.flags&2){const[x,y,z]=point;point=[add(add(mul(m[3],y),mul(m[6],z)),mul(m[0],x)),add(add(mul(m[1],x),mul(m[4],y)),mul(m[7],z)),add(add(mul(m[2],x),mul(m[5],y)),mul(m[8],z))];const[xd,yd,zd]=direction;endDirection=[add(add(mul(m[3],yd),mul(m[0],xd)),mul(m[6],zd)),add(add(mul(m[1],xd),mul(m[7],zd)),mul(m[4],yd)),add(add(mul(m[2],xd),mul(m[8],zd)),mul(m[5],yd))];}
 point=point.map((n,axis)=>add(mul(n,frame.scale),frame.position[axis]));
 const span=point.map((n,axis)=>sub(n,origin[axis])),length=mul(f(Math.sqrt(add(add(mul(span[2],span[2]),mul(span[1],span[1])),mul(span[0],span[0])))),1.5);
 const endLength=f(Math.sqrt(add(add(mul(endDirection[2],endDirection[2]),mul(endDirection[0],endDirection[0])),mul(endDirection[1],endDirection[1])))),startLength=f(Math.sqrt(add(add(mul(heading[0],heading[0]),mul(heading[1],heading[1])),mul(heading[2],heading[2]))));
 const endScale=mul(Math.min(1,f(length/endLength)),f(1/3)),startScale=mul(Math.min(1,f(length/startLength)),f(1/3));
 actor.curve=[origin,heading.map((n,axis)=>add(mul(n,startScale),origin[axis])),endDirection.map((n,axis)=>sub(point[axis],mul(n,endScale))),point];actor.curveSamples=nativeLaneCurveSamples(actor.curve);
 const step=nativeLaneParameterAt(actor.curveSamples,travel,0);actor.field178=step.parameter;output.nextParameter=step.parameter;output.overflow=step.overflow;
}
