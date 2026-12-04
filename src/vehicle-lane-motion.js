import{nativeVehicleIntegrateSpeed}from'./vehicle-speed-integration.js';
import{nativeLaneAdvance}from'./lane-distance.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
// Bounded ordinary-car branch of complete 007339e0, with its existing planned
// target/change. Queue lookup, special flags, expiry and transitions require
// their original providers and are deliberately not guessed here.
export function nativeVehicleLaneMotion(input){
 if(!input||!Number.isInteger(input.flags)||input.flags<0||input.flags>3||!finite(input.lifetime)||input.lifetime<0||!finite(input.stopCountdown)||input.stopCountdown<=0||!finite(input.parameter)||input.parameter<0||input.parameter>1||input.samples===null)throw Error('Original lane lifecycle or special flag state required');
 const integrated=nativeVehicleIntegrateSpeed(input);
 if(integrated.elapsed>f(input.lifetime))throw Error('Original vehicle expiry state required');
 // The native snap occurs after timer integration, before computing travel.
 // A nearly stopped car therefore resets its timers this step, then reaches
 // zero; the next step starts counting stopped time.
 if((input.flags&1)&&integrated.currentSpeed<=.5)integrated.currentSpeed=0;
 const travel=f(integrated.currentSpeed*f(input.delta)),next=nativeLaneAdvance(input.samples,{parameter:input.parameter,direction:input.direction,travel});
 if(next.overflow>0)throw Error('Original lane transition state required');
 return {flags:input.flags,...integrated,nextParameter:next.parameter};
}
