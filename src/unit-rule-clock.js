const int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));

// Whole005cad40. Keep raw words for the clock fields not yet consumed by
// this initializer: word5 is native Float(-1), not integer -1.
export function nativeUnitRuleClockStorage(){return [0,-1,-1,-1,-1,-1082130432,0];}

// Whole005cad70 over the actual seven-word per-Unit rule-clock storage.
// createdTick is Unit+368, copied from the real core+17a0 during creation.
// Core+64 is005e4370 (reads that same tick);+204 is005e49b0 (first matching
// period-key index, or -1). No lot-ID phase, random seed or wall clock applies.
// This initializes registration state. It does not dispatch periodic rules.
export function nativeInitializeUnitRuleClock(storage,schedule,{createdTick,getTick,resolvePeriod}={}){
 if(!Array.isArray(storage)||storage.length!==7||!storage.every(int)||!uint(createdTick)||typeof getTick!=='function'||typeof resolvePeriod!=='function')throw Error('Original Unit rule clock storage, creation tick and core interfaces required');
 if(schedule!==null&&(!schedule||!int(schedule.rate)||!int(schedule.counterOffset)||!finite(schedule.triggerTime)||!uint(schedule.triggerPeriod)||!Array.isArray(schedule.windows)||schedule.windows.length!==3||schedule.windows.some(row=>!uint(row?.period))))throw Error('Original rule schedule fields required');
 const tick=()=>{const value=getTick();if(!uint(value))throw Error('Original unsigned core tick required');return value;};
 const period=key=>{const value=resolvePeriod(key);if(!int(value))throw Error('Original signed period registry index required');return value;};
 if(schedule===null){
  if(tick()!==0)storage[0]=16-(((tick()-createdTick)>>>0)&15);
  storage[0]=(storage[0]+1)|0;return storage;
 }
 for(let i=0;i<3;i++)storage[i+1]=schedule.windows[i].period?period(schedule.windows[i].period):-1;
 if(Math.fround(schedule.triggerTime)>=0&&schedule.triggerPeriod){const index=period(schedule.triggerPeriod);if(index>=0)storage[4]=index;}
 if(storage[4]<0){
  if(schedule.rate>0&&tick()!==0)storage[0]=schedule.rate-(((tick()-createdTick)>>>0)%schedule.rate);
  storage[0]=(storage[0]+schedule.counterOffset+1)|0;
 }
 return storage;
}
