import {nativeLaneCurveSamples,nativeLaneParameterAt} from './lane-distance.js';
import {nativeDrawingCurvePoint} from './road-drawing-shapes.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
// Complete 0071f860. Scalars are the saved original .rdata values at
// d22dd4/d26b18/d26b14/d25238/cf9334/d22f74/d26ad0. Mutable global vectors
// remain required inputs, not inferred axis/zero defaults. This curve at
// actor+dc and its samples at+10c are separate from the entry curve at+4.
export function nativeBuildCarLaneChangeCurve(state,actor,id,path,p){
 const basis=state?.laneChangeBasis,style=state?.roadStyles?.[state?.pathProfiles?.[path]?.styleIndex],common=p?.getCommon?.(id);
 if(!word(state?.identity30)||!word(actor?.flags)||!finite(actor.currentSpeed)||!finite(common?.maxSpeed)||common.maxSpeed===0||!finite(style?.width)||![basis?.origin,basis?.direction,basis?.lateral].every(vector))throw Error('Original lane-change curve inputs required');
 const slow=state.identity30===0x6afe622f?150:7.5,fast=state.identity30===0x6afe622f?250:80;
 const length=add(mul(f(f(actor.currentSpeed)/f(common.maxSpeed)),sub(fast,slow)),slow),startTangent=mul(length,f(.2)),endTangent=mul(length,f(.4)),width=f(style.width)===0?5:f(style.width);
 actor.field198=0;
 const origin=basis.origin.map(f),forward=basis.direction.map(f),lateral=basis.lateral.map(value=>mul(mul(value,width),actor.flags&0x1000?-1:1));
 const end=forward.map((value,axis)=>add(add(mul(value,length),origin[axis]),lateral[axis]));
 actor.laneChangeCurve=[origin,forward.map((value,axis)=>add(mul(value,startTangent),origin[axis])),forward.map((value,axis)=>sub(end[axis],mul(value,endTangent))),end];
 actor.laneChangeSamples=nativeLaneCurveSamples(actor.laneChangeCurve);
}
// Complete 00720ff0 / 00721050, including byte wrap, signed clamp and the
// no-build edge cases. Source copies BOTH prior-lane bytes before changing.
export function nativeBeginCarLaneChange(state,actor,id,path,right,p){
 if(!word(actor?.flags)||!Array.isArray(actor.laneBytes)||actor.laneBytes.length<3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255)||typeof right!=='boolean')throw Error('Original lane-change actor bytes required');
 const previous=actor.laneBytes[2];actor.laneBytes[0]=previous;actor.laneBytes[1]=previous;
 const next=((previous+(right?1:-1))<<24)>>24;actor.laneBytes[2]=Math.min(3,Math.max(0,next));
 if(next<0||next>=4)return;
 actor.flags=(actor.flags|(right?0x2000:0x1000))>>>0;
 if(p?.buildLaneChangeCurve!==undefined){if(typeof p.buildLaneChangeCurve!=='function')throw Error('Original lane-change curve owner required');p.buildLaneChangeCurve(actor,path,id);}
 else nativeBuildCarLaneChangeCurve(state,actor,id,path,p);
}

// Complete 0071ef60. field198 is distance along the separate lane cubic,
// not its parameter. Native motion replaces longitudinal travel only until
// this cubic overflows, commits the prior-lane byte at 60%, then clears both
// lane-change flags on completion. The common argument is unused in source.
export function nativeAdvanceCarLaneChange(state,actor,record,travel,width){
 if(typeof state?.leftHandTraffic!=='boolean'||!finite(actor?.currentSpeed)||!finite(width))throw Error('Original lane-change movement state required');
 if(f(width)===0)width=5;
 if(f(actor.currentSpeed)===0)return;
 if(!word(actor.flags)||!finite(actor.field198)||!finite(actor.laneBias)||!finite(travel?.value)||!record||!Array.isArray(actor.laneBytes)||actor.laneBytes.length<3)throw Error('Original moving lane-change state required');
 const before=nativeLaneParameterAt(actor.laneChangeSamples,actor.field198,0),point=nativeDrawingCurvePoint(actor.laneChangeCurve,before.parameter);
 actor.field198=add(actor.field198,travel.value);
 const after=nativeLaneParameterAt(actor.laneChangeSamples,actor.field198,0),pose=nativeVehicleCurvePoseSample(actor.laneChangeCurve,after.parameter),v=pose.direction;
 const inverse=f(1/f(Math.sqrt(add(add(add(mul(v[2],v[2]),mul(v[1],v[1])),mul(v[0],v[0])),f(1e-8)))));
 if(after.overflow===0)travel.value=sub(pose.position[0],point[0]);
 const angle=f(Math.atan2(mul(inverse,v[1]),mul(inverse,v[0])));actor.angle194=state.leftHandTraffic?angle:mul(angle,-1);
 const ratio=f(pose.position[1]/f(width));record.nextLane=add(add(actor.laneBytes[1]<<24>>24,actor.laneBias),ratio);
 if(Math.abs(ratio)>f(.6))actor.laneBytes[0]=actor.laneBytes[2];
 if(after.overflow>0){actor.flags=(actor.flags&0xffffcfff)>>>0;actor.laneBytes[1]=actor.laneBytes[2];actor.angle194=0;}
}
