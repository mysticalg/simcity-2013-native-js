import {NativeGenerationPool} from './zoning-pools.js';
import {nativeRoadJournalHeader} from './road-world.js';
import {ResourceBins} from './bin-rules.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const functions=value=>Array.isArray(value)&&value.length<=65536&&value.every(fn=>typeof fn==='function');

// Logical 00624030 -> 005e1eb0 payload reset. The constructor's mutable
// position globals and resource-index table size remain explicit inputs.
// Keep the owned bin container, just as the native assignment keeps its
// allocation; do not replace a delivered worker with a new inventory.
export function nativeResetCoreTransactionPayload(transaction,defaults){
 if(!transaction||!(transaction.bins instanceof ResourceBins)||!Array.isArray(defaults?.position)||defaults.position.length!==3||!defaults.position.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)))||!Number.isInteger(defaults.binIndexSize)||defaults.binIndexSize<0||defaults.binIndexSize>65536)throw Error('Original transaction reset payload and constructor inputs required');
 transaction.bins.bins.clear();
 Object.assign(transaction,{entryIndex:-1,handler:0,sourceUnit:-1,sourceStamp:0xffffffff,reference10:[-1,0xffffffff],sourceRuleIndex:-1,position:defaults.position.map(Math.fround),createdTick:0,handlerIndex:-1,binIndex:Array(defaults.binIndexSize).fill(0xffff),binLimits:[1,2],binChanges:0});
}

// Complete 005e5bc0 control, registered completion interfaces and 00623510
// lifetime release. Native payload construction/assignment is a required owner;
// completion must not discard carried resources by silently clearing a Map.
// transactions is the browser LIVE-slot index. The reset object remains valid
// for existing observers; only the index is removed after the native release.
export function nativeCompleteCoreTransaction(state,id,providers={}){
 const resetTransaction=providers.resetTransaction??(transaction=>nativeResetCoreTransactionPayload(transaction,providers.transactionDefaults));
 if(!state||!signed(id)||id<0||!(state.transactions instanceof Map)||!(state.transactionPool instanceof NativeGenerationPool)||!Array.isArray(state.transactionGenerations)||!Number.isInteger(state.busy)||state.busy<0||state.busy>255||!functions(state.completionHandlers)||!functions(state.completionObservers)||!word(state.word17a0)||!word(state.word1904)||typeof state.stream?.write!=='function'||typeof resetTransaction!=='function')throw Error('Original core completion owners required');
 const transaction=state.transactions.get(id),handle=state.transactionPool.handleAt(id);
 if(!transaction||transaction.id!==id||!signed(transaction.handlerIndex)||!handle||state.transactionGenerations[id]!==parseInt(handle.slice(0,8),16))throw Error('Live original transaction completion identity required');
 if(transaction.handlerIndex>=0){
  if(state.completionHandlers.length){const handler=state.completionHandlers[transaction.handlerIndex];if(typeof handler!=='function')throw Error('Original completion handler is not registered');handler(id);}
  const previous=state.busy,count=state.completionObservers.length;state.busy=1;
  try{for(let i=0;i<count;i++){const observer=state.completionObservers[i],current=state.transactions.get(id);if(typeof observer!=='function'||!current)throw Error('Original completion observer storage became unavailable');observer(current,id);}}finally{state.busy=previous;}
 }
 const current=state.transactions.get(id);if(!current)throw Error('Original completion payload became unavailable');
 resetTransaction(current,id);
 state.transactionPool.release(handle);
 state.transactionGenerations[id]=(parseInt(handle.slice(0,8),16)+1)>>>0;
 state.transactions.delete(id);
 if(state.word1904<state.word17a0){nativeRoadJournalHeader(state.stream,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}
 nativeRoadJournalHeader(state.stream,0x20,id,0);
}
