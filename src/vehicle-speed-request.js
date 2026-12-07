// 00735300:00735a85..00735bd3, before lookahead and final integration.
// Flags remain original raw bits; no unsupported stop/turn reasons are guessed.
const f=Math.fround,mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export function nativeVehicleSpeedRequest(input){
 const keys=['currentSpeed','rate','stopDistance','thresholdDistance','desiredSpeed','delta'];
 if(!input||!keys.every(key=>finite(input[key]))||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||['currentSpeed','rate','desiredSpeed','delta'].some(key=>input[key]<0))throw Error('Invalid original vehicle speed state');
 let flags=input.flags>>>0,targetSpeed=0,speedChange;
 const speed=f(input.currentSpeed),rate=f(input.rate),distance=f(input.stopDistance),threshold=f(input.thresholdDistance),desired=f(input.desiredSpeed),delta=f(input.delta);
 if(!(flags&(1<<10))&&(flags&((1<<15)|(1<<16))))flags=(flags|1)>>>0;
 if(!(flags&1)){targetSpeed=desired;speedChange=mul(rate,delta);}
 else{
  let request=speed===0?0:rate;
  if(speed!==0&&distance>0&&!(flags&((1<<15)|(1<<16)))){
   if(distance>threshold){flags=(flags&0xfffffffe)>>>0;targetSpeed=desired;}
   else request=f(mul(speed,speed)/mul(distance,2));
  }
  const cap=mul(rate,1.100000023841858);if(request>cap)request=cap;
  speedChange=mul(request,delta);if(speedChange>speed)speedChange=speed;
  flags=(flags&0xfffe7fff)>>>0;
 }
 if(threshold>distance&&(flags&(1<<20))&&targetSpeed>100)targetSpeed=100;
 if(!finite(targetSpeed)||!finite(speedChange))throw Error('Nonfinite original vehicle speed request');
 return {flags,targetSpeed,speedChange};
}
export function nativeVehicleSpeedPlan(input){
 return nativeVehicleSpeedLimits(input,nativeVehicleSpeedRequest(input));
}
// The road planner stores its initial request before invoking native lookahead.
// Exposing the remaining block preserves that callback's actual observations
// and mutations without recomputing an earlier request after the callback.
export function nativeVehicleSpeedLimits(input,request){
 const fields=['lookaheadSpeed','lookaheadDistance','storedLimitSpeed','storedLimitDistance'];
 if(!input||!fields.every(key=>finite(input[key]))||!['currentSpeed','delta','rate','desiredSpeed'].every(key=>finite(input[key]))||!request||!Number.isInteger(request.flags)||request.flags<0||request.flags>0xffffffff||![request.targetSpeed,request.speedChange].every(finite)||input.lookaheadSpeed<0||input.storedLimitSpeed<0)throw Error('Missing original vehicle lookahead state');
 const speed=f(input.currentSpeed),delta=f(input.delta),rate=f(input.rate),storedSpeed=f(input.storedLimitSpeed);
 let limit=f(input.lookaheadSpeed),distance=f(input.lookaheadDistance),targetSpeed=request.targetSpeed,speedChange=request.speedChange;
 if(limit>storedSpeed){limit=storedSpeed;distance=f(input.storedLimitDistance);}
 if(targetSpeed>limit&&!(request.flags&1)&&distance>0)speedChange=f(mul(Math.abs(f(mul(limit,limit)-mul(speed,speed))),delta)/mul(distance,2));
 if(targetSpeed>limit)targetSpeed=limit;
 const desired=f(input.desiredSpeed);if(targetSpeed>desired)targetSpeed=desired;
 const cap=mul(rate,delta);if(speedChange>cap)speedChange=cap;
 if(!finite(targetSpeed)||!finite(speedChange))throw Error('Nonfinite original vehicle speed plan');
 return {flags:request.flags,targetSpeed,speedChange};
}
