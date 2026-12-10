import{nativeVehicleIntegrateSpeed}from'./vehicle-speed-integration.js';
import{nativeLaneAdvance}from'./lane-distance.js';
import{nativeAdvanceCarLaneChange}from'./car-lane-change.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
//Bit25 and bit2 pass through travel. Bits3/9/24 are consumed by the
//record owner's separate source-order moving-junction phase.
const passiveFlags=0x0300c31c;
// Ordinary-car travel phase of 007339e0, with existing planned target/change.
// Exposes excess travel for original 0072acd0 continuation; it does not apply
// that routine's route/queue effects. The guarded wrapper below rejects it.
export function nativeVehicleLaneTravel(input,integratedPhase){
 if(!input||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||(input.flags&~(0x183003|passiveFlags))||!finite(input.lifetime)||input.lifetime<0||!finite(input.stopCountdown)||(!integratedPhase&&input.stopCountdown<=0)||!finite(input.parameter)||input.parameter<0||input.parameter>1||input.samples===null)throw Error('Original lane lifecycle or special flag state required');
 const integrated=integratedPhase??nativeVehicleIntegrateSpeed(input);
 if((input.flags&0x11)===0x11&&integrated.currentSpeed<=.5)throw Error('Original stopped-turn lifecycle owner required');
 if(integrated.elapsed>f(input.lifetime))throw Error('Original vehicle expiry state required');
 // The native snap occurs after timer integration, before computing travel.
 // A nearly stopped car therefore resets its timers this step, then reaches
 // zero; the next step starts counting stopped time.
 if((input.flags&1)&&integrated.currentSpeed<=.5)integrated.currentSpeed=0;
 const travel={value:f(integrated.currentSpeed*f(input.delta))},laneMotion={};
 if(input.flags&0x3000){
  const actor={...input,...integrated};nativeAdvanceCarLaneChange(input,actor,input.record,travel,input.laneWidth);
  Object.assign(laneMotion,{flags:actor.flags,field198:actor.field198,angle194:actor.angle194});
 }
 const next=nativeLaneAdvance(input.samples,{parameter:input.parameter,direction:input.direction,travel:travel.value});
 return {flags:input.flags,...integrated,...laneMotion,nextParameter:next.parameter,overflow:next.overflow,...(input.flags&0x180000?{travel:travel.value}:{})};
}

// Flag22 branch of 007339e0. It advances the actual incoming destination
// cubic independently of the road cursor. Target entry on overflow belongs
// to the approach-aware record owner, not an automatic arrival/retirement.
export function nativeVehicleDestinationCurveTravel(input,integratedPhase){
 if(!input||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||!(input.flags&0x400000)||(input.flags&~(0x583003|passiveFlags))||!finite(input.lifetime)||input.lifetime<0||!finite(input.stopCountdown)||(!integratedPhase&&input.stopCountdown<=0)||!finite(input.field178)||input.field178<0||input.field178>1)throw Error('Original incoming destination curve state required');
 const integrated=integratedPhase??nativeVehicleIntegrateSpeed(input);if(integrated.elapsed>f(input.lifetime))throw Error('Original vehicle expiry state required');
 if((input.flags&0x11)===0x11&&integrated.currentSpeed<=.5)throw Error('Original stopped-turn lifecycle owner required');
 if((input.flags&1)&&integrated.currentSpeed<=.5)integrated.currentSpeed=0;
 const travel={value:f(integrated.currentSpeed*f(input.delta))},laneMotion={};
 if(input.flags&0x3000){const actor={...input,...integrated};nativeAdvanceCarLaneChange(input,actor,input.record,travel,input.laneWidth);Object.assign(laneMotion,{flags:actor.flags,field198:actor.field198,angle194:actor.angle194});}
 const next=nativeLaneAdvance(input.curveSamples,{parameter:input.field178,direction:0,travel:travel.value});
 return {flags:input.flags,...integrated,...laneMotion,nextParameter:next.parameter,overflow:next.overflow,travel:travel.value};
}
export function nativeVehicleLaneMotion(input){
 const {overflow,...motion}=nativeVehicleLaneTravel(input);
 if(overflow>0)throw Error('Original lane transition state required');
 return motion;
}

// Entry-curve branch of 007339e0, before its complete 0072e4e0 handoff.
// Curve progress belongs to actor+178, independently of the road queue's
// parameters. Arrival/turn/expiry branches require their actual consumers.
export function nativeVehicleRoadEntryTravel(input,integratedPhase){
 if(!input||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||!(input.flags&0x20000)||input.flags&((1<<10)|(1<<22)|(1<<12)|(1<<13))||!finite(input.lifetime)||input.lifetime<0||!finite(input.field178)||input.field178<0||input.field178>1||input.curveSamples===null)throw Error('Original road-entry lifecycle state required');
 return curveTravel(input,integratedPhase);
}
//The same734849 curve branch is selected by bit10 for a real junction.
//The queue cursor is independently committed by72AE80 in both cases.
export function nativeVehicleJunctionCurveTravel(input,integratedPhase){
 if(!input||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||!(input.flags&0x400)||input.flags&((1<<17)|(1<<22))||!finite(input.lifetime)||input.lifetime<0||!finite(input.field178)||input.field178<0||input.field178>1||input.curveSamples===null)throw Error('Original junction-curve lifecycle state required');
 return curveTravel(input,integratedPhase);
}
function curveTravel(input,integratedPhase){
 const integrated=integratedPhase??nativeVehicleIntegrateSpeed({...input,stopCountdown:input.stopCountdown<=0?5:input.stopCountdown});
 if((input.flags&1)&&(input.flags&((1<<4)|(1<<18)))&&integrated.currentSpeed<=.5)throw Error('Original road-entry stopping/arrival consumers required');
 if(integrated.elapsed>f(input.lifetime))throw Error('Original vehicle expiry state required');
 if((input.flags&1)&&integrated.currentSpeed<=.5)integrated.currentSpeed=0;
 //7339E0 invokes71EF60 before choosing road/entry/junction travel. A
 //previously started lane change can therefore remain active on a junction.
 const travel={value:f(integrated.currentSpeed*f(input.delta))},laneMotion={};
 if(input.flags&0x3000){const actor={...input,...integrated};nativeAdvanceCarLaneChange(input,actor,input.record,travel,input.laneWidth);Object.assign(laneMotion,{flags:actor.flags,field198:actor.field198,angle194:actor.angle194});}
 const next=nativeLaneAdvance(input.curveSamples,{parameter:input.field178,direction:0,travel:travel.value});
 return {...integrated,...laneMotion,nextParameter:next.parameter,overflow:next.overflow};
}
