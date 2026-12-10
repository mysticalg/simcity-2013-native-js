import {nativeUnitRuleTriggerDue} from './unit-rule-trigger.js';
const f=Math.fround,int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
//Per-registration clock/window/chance/active-state stage in005DEA60. This
//does not skip the caller's Unit refresh, observer, queue ordering or dispatch
//owners. In particular, a failed window still consumes a due native clock.
export function nativeUnitPeriodicEligible(clock,schedule,rule,core,{unitIndex,createdTick,stateByte67,randomState}){
 if(!Array.isArray(clock)||clock.length!==7||!clock.every(int)||!int(schedule?.rate)||!finite(schedule.chance)||!Array.isArray(schedule.windows)||schedule.windows.length!==3||schedule.windows.some(row=>!finite(row.start)||!finite(row.end))||!word(rule?.raw?.[1])||!word(core?.chanceWord)||!int(unitIndex)||!word(createdTick)||!Number.isInteger(stateByte67)||stateByte67<0||stateByte67>255)throw Error('Original Unit periodic clock/schedule/state required');
 if(clock[4]<0){clock[0]=(clock[0]-1)|0;if(clock[0]>=1)return false;clock[0]=schedule.rate;}
 else if(!nativeUnitRuleTriggerDue(clock,schedule,rule,core,unitIndex,createdTick,randomState))return false;
 for(let i=0;i<3;i++){
  const period=clock[i+1];if(period<0)break;const value=core.periods?.fractions?.[period];if(!finite(value))throw Error('Actual native periodic window fraction required');
  const {start,end}=schedule.windows[i],time=f(value),a=f(start),b=f(end);
  if(b>a?(time<a||time>=b):(time<a&&time>=b))return false;
 }
 const chance=f(schedule.chance);
 if(chance<1){const sample=f(f(f(core.chanceWord|0)*2**-32)+.5);core.chanceWord=Math.imul(core.chanceWord,0x278dde6d)>>>0;if(sample>chance)return false;}
 return !(rule.raw[1]&8)||stateByte67===((rule.raw[1]>>>4)&1);
}

//The original candidate ordering key incorporates the per-rule cache word;
//it is not a browser queue position or a new random tie-breaker.
export function nativeUnitPeriodicPriority(priority,cacheWord){
 if(!int(priority)||!int(cacheWord))throw Error('Original periodic priority/cache word required');
 const inverse=(-cacheWord)|0,penalty=(((((inverse-15)|0)>>31)&(inverse^15))^15)&(cacheWord>>31);
 return (Math.imul(priority,16)+penalty)|0;
}
