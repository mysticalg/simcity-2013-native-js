import {nativeRoadJournalHeader} from './road-world.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;

//Whole005E5710 integer stepping owner. The phase consumers are actual core
//interfaces, not a guessed setInterval, Unit age callback or car render loop.
//The Float-based live frame accumulator005E54D0 is a separate entry point.
export function nativeAdvanceCoreTicks(state,ticks,providers){
 if(!state||!word(state.word17a0)||!word(state.word1904)||!Number.isFinite(state.remainder)||!Number.isFinite(Math.fround(state.remainder))||!word(ticks)||ticks>65536||typeof state.stream?.write!=='function')throw Error('Original core tick state and bounded tick count required');
 for(const method of['prepare','beforeLastTick','advancePeriods','phase5dcc40','phase5dcf80','phase5dea60','phase5dd340','processBudget','finishFrame'])if(typeof providers?.[method]!=='function')throw Error('Original core tick phase consumer required: '+method);
 const count=(value,label)=>{if(!signed(value))throw Error('Original signed core phase count required: '+label);return value;};
 state.count1890=0;state.count1890=(state.count1890+count(providers.prepare(),'prepare'))|0;
 for(let tick=0;tick<ticks;tick++){
  if(tick===ticks-1)providers.beforeLastTick();
  state.word17a0=(state.word17a0+1)>>>0;providers.advancePeriods();state.word17b0=0;
  const first=count(providers.phase5dcc40(),'5dcc40'),second=count(providers.phase5dcf80(),'5dcf80'),third=count(providers.phase5dea60(),'5dea60'),fourth=count(providers.phase5dd340(),'5dd340');
  if(((first+second+third+fourth)|0)>0&&state.word1904<state.word17a0){nativeRoadJournalHeader(state.stream,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}
  providers.processBudget(0x7fffffff);state.count1890=(state.count1890+count(providers.prepare(),'prepare'))|0;
 }
 providers.finishFrame(state.remainder);return ticks;
}
