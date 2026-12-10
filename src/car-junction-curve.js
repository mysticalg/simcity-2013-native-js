import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),sqrt=n=>f(Math.sqrt(n));
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
function style(state,path){const value=state?.roadStyles?.[state?.pathProfiles?.[path]?.styleIndex];if(!finite(value?.width)||!finite(value.offset))throw Error('Original junction curve road style required');return value;}
function bound(state,path,field,lane){const value=state?.laneIntervals?.[path]?.[field]?.[lane];if(!finite(value))throw Error('Original junction curve lane boundary required');return f(value);}
//Complete00722CF0. The caller owns whether to store this cubic at actor+4
//or in temporary output. It deliberately does not change its sample table:
//the source callers perform006C68E0 separately after publishing the curve.
export function nativeCarJunctionCurve(state,fromPath,fromDirection,toPath,toDirection,record,actor,p={}){
 const currentLane=actor?.laneBytes?.[2];
 if(typeof state?.leftHandTraffic!=='boolean'||![fromPath,toPath].every(n=>signed(n)&&n>=0)||![fromDirection,toDirection].every(n=>n===0||n===1)||!Number.isInteger(currentLane)||currentLane<0||currentLane>3||!finite(record?.previousLane)||!signed(record.agentId)||record.agentId<0||!finite(actor.laneBias))throw Error('Original junction curve actor/road inputs required');
 const roadCurve=path=>typeof p.roadCurve==='function'?p.roadCurve(path):typeof p.curve==='function'?p.curve(path):nativeGraphPathCurve(state.roadGraph,path);
 const first=nativeVehicleCurvePoseSample(roadCurve(fromPath),bound(state,fromPath,fromDirection===0?'maximum':'minimum',currentLane));
 const lateral=(sample,distance)=>{
  const x=sample.direction[1],y=f(-sample.direction[0]),inverse=div(1,sqrt(add(add(mul(y,y),mul(x,x)),f(1e-8))));
  return sample.position.map((n,axis)=>add(mul(mul(axis===0?x:axis===1?y:0,inverse),distance),n));
 };
 const firstStyle=style(state,fromPath),fromSign=fromDirection===0?1:-1,side=state.leftHandTraffic?-1:1;
 let origin=lateral(first,mul(mul(add(mul(firstStyle.width,record.previousLane),firstStyle.offset),side),fromSign));
 const nextLane=typeof p.laneAtCachedPath==='function'?p.laneAtCachedPath(actor,record.agentId,0):nativeCarLaneAtCachedPath(state,actor,record.agentId,0,p);
 if(!signed(nextLane)||nextLane<0||nextLane>3)throw Error('Original junction curve future lane required');
 const last=nativeVehicleCurvePoseSample(roadCurve(toPath),bound(state,toPath,toDirection===0?'oppositeMinimum':'oppositeMaximum',nextLane)),lastStyle=style(state,toPath),toSign=toDirection===0?1:-1;
 let end=lateral(last,mul(mul(add(mul(add(nextLane,actor.laneBias),lastStyle.width),lastStyle.offset),side),toSign));
 if(fromPath===toPath){
  //Pinned Float00D024D4, distinct from geometric epsilon00CF8CD0.
  const epsilon=f(1e-6);origin=[add(mul(first.direction[1],epsilon),origin[0]),add(mul(f(-first.direction[0]),epsilon),origin[1]),origin[2]];
  end=[add(mul(last.direction[1],epsilon),end[0]),add(mul(f(-last.direction[0]),epsilon),end[1]),end[2]];
 }
 const delta=end.map((n,axis)=>sub(n,origin[axis])),chord=sqrt(add(add(mul(delta[0],delta[0]),mul(delta[2],delta[2])),mul(delta[1],delta[1])));
 const firstLength=sqrt(add(add(mul(first.direction[0],first.direction[0]),mul(first.direction[2],first.direction[2])),mul(first.direction[1],first.direction[1])));
 const lastLength=sqrt(add(add(mul(last.direction[2],last.direction[2]),mul(last.direction[0],last.direction[0])),mul(last.direction[1],last.direction[1])));
 let firstRatio=div(chord,firstLength),lastRatio=div(chord,lastLength);if(firstRatio>1)firstRatio=1;if(lastRatio>1)lastRatio=1;
 const firstScale=mul(mul(firstRatio,fromSign),f(1/3)),lastScale=mul(mul(lastRatio,toSign),f(1/3));
 const curve=[origin,origin.map((n,axis)=>add(mul(first.direction[axis],firstScale),n)),end.map((n,axis)=>sub(n,mul(last.direction[axis],lastScale))),end];
 if(!curve.flat().every(finite))throw Error('Original junction curve produced nonfinite geometry');return curve;
}
export function nativeWriteCarJunctionCurve(state,fromPath,fromDirection,toPath,toDirection,record,actor,p={}){
 const curve=nativeCarJunctionCurve(state,fromPath,fromDirection,toPath,toDirection,record,actor,p);actor.curve=curve;return curve;
}
