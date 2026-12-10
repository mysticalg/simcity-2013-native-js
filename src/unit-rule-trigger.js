import {nativeVehicleRouteRandomFraction} from './vehicle-route-random.js';
import {nativeCorePeriodFloorFloat as floor} from './native-core-periods.js';
const f=Math.fround,int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const bytes=new DataView(new ArrayBuffer(4)),raw=n=>{bytes.setFloat32(0,n,true);return bytes.getInt32(0,true);},scalar=n=>{bytes.setInt32(0,n,true);return bytes.getFloat32(0,true);};
function inputs(clock,schedule,rule,core,unitIndex,createdTick){
 if(!Array.isArray(clock)||clock.length!==7||!clock.every(int)||clock[4]<0||!finite(scalar(clock[5]))||!finite(schedule?.triggerTime)||!finite(schedule.triggerVariance)||schedule.triggerVariance<0||!int(schedule.triggerCount)||!word(rule?.raw?.[0])||!word(rule.raw[1])||!word(core?.word17a0)||!int(unitIndex)||!word(createdTick))throw Error('Original trigger clock, schedule, Unit and core state required');
 const index=clock[4],periods=core.periods;
 if(!periods||!['factors','phases','fractions','cycles'].every(key=>Array.isArray(periods[key])&&index<periods[key].length&&finite(periods[key][index]))||periods.factors[index]<=0)throw Error('Actual registered native trigger period required');
 return{index,periods};
}
//Whole005CB1A0. Constructor clock words are raw32-bit storage. Source
//creationTick>0 uses its deterministic Unit/rule/tick jitter seed; zero or a
//signed-negative tick consumes the distinct00E7AD80 RNG through005CB130.
export function nativePrepareUnitRuleTrigger(clock,schedule,rule,core,unitIndex,createdTick,randomState){
 const {index,periods}=inputs(clock,schedule,rule,core,unitIndex,createdTick),nominal=f(schedule.triggerTime),variance=f(schedule.triggerVariance),step=f(periods.factors[index]),staggered=!!(rule.raw[1]&1);
 let trigger;
 if((createdTick|0)>0){
  const identity=rule.raw[0];let seed=(unitIndex*2)|(createdTick&1);seed=(seed*4)|(unitIndex&2);seed=(seed*2)|(createdTick&2);seed=(seed*4)|(createdTick&4);seed=(seed*2)|(identity&4);seed=(seed*4)|(createdTick&8);seed=(seed*2)|(identity&8);seed=(seed<<5)|(createdTick&255);seed=(seed<<4)|(unitIndex&15);seed=(seed<<8)|(createdTick&15);seed=(seed<<4)|(identity&0xf0f);
  trigger=f(f(f(f(f(f(seed|0)*2**-32)+.5)*variance)*2)-variance);trigger=f(trigger+nominal);
 }else{
  const random=nativeVehicleRouteRandomFraction(randomState),offset=Math.max(-variance,Math.min(variance,random*(variance-(-variance))+(-variance)));trigger=f(offset+nominal);
 }
 const now=f((f(periods.cycles[index])+f(periods.fractions[index]))-step);let desired;
 if(!staggered)desired=f(floor(f(now-nominal))+1);
 else{
  const divisor=(raw(f(f(1/step)+12582912))+0xb4c00000)|0;
  if(divisor<=0)throw Error('Native trigger reciprocal divisor outside supported positive range');
  const phaseTicks=(raw(f(f(periods.phases[index])*divisor+12582912))+0xb4c00000)|0,remainder=((phaseTicks+(createdTick|0))|0)%divisor;
  desired=f(floor(now)+f(f(remainder)*step));
 }
 desired=f(desired+trigger);const half=f(step*.5),lower=f(now-half),upper=f(f(half+now)+1);
 if(desired<lower)desired=f(desired+1);else if(desired>upper)desired=f(desired-1);
 if(desired<0)desired=f(desired+1);clock[5]=raw(desired);
 if(schedule.triggerCount>0){
  const elapsed=(((core.word17a0-1)|0)-(createdTick|0))|0;
  if(elapsed===0)clock[6]=0;
  else{const correction=staggered?nominal:f(1-f(desired-now)),remaining=f(f(f(elapsed)*step)-correction);clock[6]=remaining<=0?0:(Math.trunc(remaining)+1)|0;}
 }
 return clock;
}
//Whole005D0E90, including lazy trigger initialization and the source Float
//comparison against cycle+fraction. Windows/chance remain the caller's next
//stage; an eligible trigger alone does not consume or dispatch a Unit rule.
export function nativeUnitRuleTriggerDue(clock,schedule,rule,core,unitIndex,createdTick,randomState){
 const {index,periods}=inputs(clock,schedule,rule,core,unitIndex,createdTick);
 if(scalar(clock[5])<0)nativePrepareUnitRuleTrigger(clock,schedule,rule,core,unitIndex,createdTick,randomState);
 if(schedule.triggerCount>0&&clock[6]>=schedule.triggerCount)return false;
 const current=f(f(periods.cycles[index])+f(periods.fractions[index]));if(scalar(clock[5])>current)return false;
 clock[5]=raw(f(scalar(clock[5])+1));clock[6]=(clock[6]+1)|0;return true;
}
