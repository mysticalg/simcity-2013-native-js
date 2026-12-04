// 007368e0 dispatcher schedule. Consumers must still perform original prepare
// and per-step motion updates; this plan does not move or spawn any agent.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
export const NATIVE_VEHICLE_MAX_STEP=f(.1),NATIVE_VEHICLE_MIN_REMAINDER=1/65536;
export function nativeVehicleStepSchedule(delta,initial){
 if(!finite(delta)||delta<0||!finite(initial?.currentDelta)||!finite(initial.previousDelta))throw Error('Invalid original vehicle time state');
 delta=f(delta);let currentDelta=f(initial.currentDelta),previousDelta=f(initial.previousDelta);
 const result={prepareCount:delta===0?0:1,steps:[],currentDelta,previousDelta};
 if(delta===0)return {...result,currentDelta:0};
 let remaining=delta,iterations=0;
 do{
  if(++iterations>10000)throw Error('Vehicle update exceeds verified browser step budget');
  if(remaining>NATIVE_VEHICLE_MAX_STEP){currentDelta=NATIVE_VEHICLE_MAX_STEP;result.steps.push({currentDelta,previousDelta});}
  else if(remaining>NATIVE_VEHICLE_MIN_REMAINDER){currentDelta=remaining;result.steps.push({currentDelta,previousDelta});}
  remaining=f(remaining-NATIVE_VEHICLE_MAX_STEP);previousDelta=currentDelta;
 }while(remaining>0);
 return {...result,currentDelta,previousDelta};
}
