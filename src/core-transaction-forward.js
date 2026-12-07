import {ResourceBins} from './bin-rules.js';
import {NativeGenerationPool} from './zoning-pools.js';
import {nativeRoadJournalHeader,nativeRoadJournalWord} from './road-world.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)));
const functions=value=>Array.isArray(value)&&value.length<=65536&&value.every(fn=>typeof fn==='function');

//005DE680/005E3B90/005E1CC0/006072A0: replace the prototype, then carry
// strictly positive old amounts into matching new bins, clamped to their NEW
// capacity. Missing resources disappear; zero amounts retain prototype values.
// The original owned container survives, including its assignment metadata.
export function nativeRebindTransactionInventory(transaction,prototype){
 if(!(transaction?.bins instanceof ResourceBins)||!(prototype?.bins instanceof ResourceBins)||!Array.isArray(prototype.binIndex)||prototype.binIndex.length>65536||!prototype.binIndex.every(n=>Number.isInteger(n)&&n>=0&&n<=65535)||!Array.isArray(prototype.binLimits)||prototype.binLimits.length!==2||!prototype.binLimits.every(Number.isFinite)||!word(prototype.binChanges))throw Error('Original transaction/prototype inventory and assignment metadata required');
 const previous=[...transaction.bins.bins].map(([id,row])=>[id,row.amount]),next=new ResourceBins([...prototype.bins.bins].map(([id,row])=>[id,row.amount,row.capacity]));
 for(const[id,amount]of previous){const bin=next.get(id);if(amount>0&&bin)bin.amount=Math.min(amount,bin.capacity);}
 transaction.bins.bins.clear();for(const[id,row]of next.bins)transaction.bins.set(id,row.amount,row.capacity);
 transaction.binIndex=[...prototype.binIndex];transaction.binLimits=[...prototype.binLimits];transaction.binChanges=prototype.binChanges;
}

export function nativeInvalidateTransactionIdentity(state,id){
 const transaction=state?.transactions?.get(id),pool=state?.transactionPool,handle=pool instanceof NativeGenerationPool?pool.handleAt(id):null;
 if(!handle||!transaction||!Array.isArray(state.transactionGenerations)||state.transactionGenerations[id]!==parseInt(handle.slice(0,8),16)||transaction.stamp!==state.transactionGenerations[id])throw Error('Owned live transaction identity required for rebind');
 const next=pool.invalidate(handle),stamp=parseInt(next.slice(0,8),16);transaction.stamp=state.transactionGenerations[id]=stamp;return stamp;
}

//Complete005E5D20. A kind3 deferred action rebinds the SAME transaction and
// carried inventory. It is not a fresh departure, a second worker or a timer.
// +1F4 observers are distinct from startup(+1E4)/completion(+224) observers.
export function nativeForwardCoreTransaction(state,id,targetUnit,ruleIndex,providers={}){
 if(!state||!signed(id)||id<0||!signed(targetUnit)||!signed(ruleIndex)||ruleIndex<0||!(state.transactions instanceof Map)||!functions(state.completionHandlers)||!functions(state.handlers)||!functions(state.forwardObservers)||!word(state.word17a0)||!word(state.word1904)||!Number.isInteger(state.busy)||state.busy<0||state.busy>255||!Number.isInteger(state.allowUnknownHandlerByte)||state.allowUnknownHandlerByte<0||state.allowUnknownHandlerByte>255||typeof state.stream?.write!=='function')throw Error('Original core forward state required');
 for(const method of ['ruleForIndex','resolveHandler','unitReference','unitPosition','completeTransaction','ruleJournalWord'])if(typeof providers[method]!=='function')throw Error('Original forward consumer required: '+method);
 const transaction=state.transactions.get(id),rule=providers.ruleForIndex(ruleIndex);
 if(!transaction||transaction.id!==id||!signed(transaction.entryIndex)||!word(transaction.handler)||!signed(transaction.sourceRuleIndex)||!signed(transaction.handlerIndex)||!rule||typeof rule.id!=='string'||!/^[0-9a-f]{8}$/i.test(rule.id)||!Array.isArray(rule.transports)||!word(rule.transportId)||!word(rule.handlerId))throw Error('Owned transaction and original forward rule required');
 let nextHandler=transaction.handler,nextEntry=transaction.entryIndex,nextRule=transaction.sourceRuleIndex,changed=false;
 if(rule.transports.length){nextRule=ruleIndex;changed=true;}
 if(rule.transportId){
  if(typeof providers.selectEntry!=='function')throw Error('Original seeded entry selector required');
  const byte=state.word17a0&255,seed=(((id&255)<<24)|(byte<<16)|((targetUnit&255)<<8)|byte)>>>0,entry=providers.selectEntry(rule.transportId,seed);
  if(!signed(entry))throw Error('Original selected transport index required');
  if(entry>=0&&entry!==nextEntry){nextEntry=entry;changed=true;}
 }
 let handler=rule.handlerId;
 if(!handler&&rule.transportId){if(typeof providers.handlerForIdentity!=='function')throw Error('Original identity-to-handler registry required');handler=providers.handlerForIdentity(rule.transportId);if(!word(handler))throw Error('Original default transport handler required');}
 if(handler&&handler!==nextHandler)nextHandler=handler;
 else if(!changed)return {rebound:false,completed:false};
 const handlerIndex=providers.resolveHandler(nextHandler);if(!signed(handlerIndex))throw Error('Original handler registry index required');
 if(!state.allowUnknownHandlerByte&&handlerIndex<0){providers.completeTransaction(id);return{rebound:false,completed:true};}
 if(state.completionHandlers.length&&transaction.handlerIndex>=0){const complete=state.completionHandlers[transaction.handlerIndex];if(typeof complete!=='function')throw Error('Original previous handler not registered');complete(id);}
 transaction.sourceRuleIndex=nextRule;transaction.handler=nextHandler;
 const reference=providers.unitReference(targetUnit);if(!signed(reference?.slot)||!word(reference?.stamp))throw Error('Original target unit reference required');
 transaction.reference10=[reference.slot,reference.stamp];
 if(targetUnit>=0){const position=providers.unitPosition(targetUnit);if(!vector(position))throw Error('Original target unit position required');transaction.position=position.map(Math.fround);}
 transaction.handlerIndex=handlerIndex;
 if(transaction.entryIndex!==nextEntry){
  transaction.entryIndex=nextEntry;
  if(nextEntry>=0){
   if(typeof providers.entryPrototype!=='function')throw Error('Original entry prototype registry required');
   const prototype=providers.entryPrototype(nextEntry);if(!(prototype?.bins instanceof ResourceBins))throw Error('Original entry inventory required');
   if(prototype.bins.bins.size)nativeRebindTransactionInventory(transaction,prototype);
  }
  nativeInvalidateTransactionIdentity(state,id);
 }
 transaction.createdTick=state.word17a0;
 const previousBusy=state.busy,count=state.forwardObservers.length;state.busy=1;
 try{for(let i=0;i<count;i++){const observer=state.forwardObservers[i];if(typeof observer!=='function')throw Error('Original forward observer became unavailable');observer(transaction,id);}}finally{state.busy=previousBusy;}
 let started=false;
 if(state.handlers.length&&transaction.handlerIndex>=0){const start=state.handlers[transaction.handlerIndex];if(typeof start!=='function')throw Error('Original rebound handler not registered');start(id,transaction);started=true;}
 if(state.word1904<state.word17a0){nativeRoadJournalHeader(state.stream,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}
 nativeRoadJournalHeader(state.stream,0x2c,id,targetUnit);
 const journalWord=providers.ruleJournalWord(parseInt(rule.id,16));if(!word(journalWord))throw Error('Original forward rule journal value required');nativeRoadJournalWord(state.stream,journalWord,0);
 return {rebound:true,completed:false,started,handlerIndex:transaction.handlerIndex};
}
