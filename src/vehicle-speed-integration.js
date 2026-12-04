// Complete 0071db30. Raw native time/speed units remain unresolved.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export const NATIVE_VEHICLE_STOP_COUNTDOWN_RESET=5;
export function nativeVehicleIntegrateSpeed(input){
 const fields=['currentSpeed','targetSpeed','speedChange','acceleration','delta','elapsed','stopCountdown','stoppedTime'];
 if(!input||!fields.every(key=>finite(input[key]))||!Number.isInteger(input.flags)||input.flags<0||input.flags>0xffffffff||['currentSpeed','targetSpeed','speedChange','acceleration','delta'].some(key=>input[key]<0))throw Error('Invalid original vehicle integration state');
 let speed=f(input.currentSpeed),stopCountdown=f(input.stopCountdown),stoppedTime=f(input.stoppedTime);
 const target=f(input.targetSpeed),delta=f(input.delta),elapsed=f(f(input.elapsed)+delta);
 if(speed>target){speed=f(speed-f(input.speedChange));if(speed<target)speed=target;}
 else if(speed<target){speed=f(f(f(input.acceleration)*delta)+speed);if(speed>target)speed=target;}
 if(speed<=0&&!(input.flags&2)){stopCountdown=f(stopCountdown-delta);stoppedTime=f(delta+stoppedTime);}
 else{stopCountdown=NATIVE_VEHICLE_STOP_COUNTDOWN_RESET;stoppedTime=0;}
 if(![speed,elapsed,stopCountdown,stoppedTime].every(finite))throw Error('Nonfinite original vehicle integration result');
 return {currentSpeed:speed,elapsed,stopCountdown,stoppedTime};
}
