import {nativeRoadJournalHeader,nativeRoadJournalWord} from './road-world.js';
import {nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {nativeRefreshCoreUnitSinks} from './core-sink-refresh.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original core delivery consumer required: '+key);return p[key](...args);};
function entry(state,id,unitIndex,ruleIndex){if(!byte(state?.busy)||!signed(id)||id<0||!signed(unitIndex)||unitIndex<0||!signed(ruleIndex)||ruleIndex<0)throw Error('Original core delivery indices/guard required');}
function unitFor(state,index){const unit=state.units?.[index];if(!unit||!signed(unit.definitionIndex))throw Error('Original delivery unit required');return unit;}
function transactionFor(state,id){const transaction=state.transactions?.get(id);if(!transaction||transaction.id!==id||!signed(transaction.entryIndex))throw Error('Original delivered transaction required');return transaction;}
function definitionByte(definition){if(!byte(definition?.transferInventoryByte))throw Error('Original transport inventory-delivery byte required');return definition.transferInventoryByte;}
function bindingFor(definition,index){const binding=definition?.deliveryBindings?.[index];if(!signed(binding?.sinkIndex)||!signed(binding.actionRuleIndex))throw Error('Original unit delivery-rule binding required');return binding;}
function cacheFor(unit,index){const cache=unit.deliveryRules?.[index];if(!signed(cache?.targetIndex)||!signed(cache.instanceIndex))throw Error('Original per-unit delivery rule cache required');return cache;}
function command(state,opcode,a,b){if(!word(state.word17a0)||!word(state.word1904))throw Error('Original core command words required');if(state.word1904<state.word17a0){nativeRoadJournalHeader(state.stream,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}nativeRoadJournalHeader(state.stream,opcode,a,b);}
function observers(state,key,args){const values=state[key];if(!Array.isArray(values)||values.length>65536)throw Error('Original delivery observer storage required');const count=values.length;for(let i=0;i<count;i++){const observer=state[key]?.[i];if(typeof observer!=='function')throw Error('Original delivery observer became unavailable');observer(...args);}}
function guard(state,action){const previous=state.busy;state.busy=1;try{return action();}finally{state.busy=previous;}}
function createBinding(state,unit,unitIndex,ruleIndex,actionRuleIndex,providers){
 const instance=call(providers,'createRuleInstance',unit,actionRuleIndex,state);if(!signed(instance))throw Error('Original created rule instance index required');cacheFor(unit,ruleIndex).instanceIndex=instance;
 guard(state,()=>{observers(state,'ruleObservers',[unit,instance,unitIndex]);command(state,0x22,unitIndex,ruleIndex);});return instance;
}
function binRows(transaction,providers){const rows=call(providers,'transactionBins',transaction);if(!Array.isArray(rows)||rows.length>100000)throw Error('Original transaction bin vector required');return rows;}
function bin(row){if(!Number.isInteger(row?.index)||row.index< -32768||row.index>32767||!signed(row.amount))throw Error('Original transaction bin row required');return row;}
function unitBin(unit,index,providers){const value=call(providers,'unitResourceBin',unit,index);if(value!==null&&(!signed(value?.amount)||!signed(value.capacity)))throw Error('Original unit resource bin required');return value;}

// Complete logical control/resource flow of 005d6700. Script definitions,
// instance allocation and rule eligibility remain actual registered owners.
export function nativeCoreCanDeliver(state,id,unitIndex,ruleIndex,providers){
 entry(state,id,unitIndex,ruleIndex);if(state.busy)return false;
 const unit=unitFor(state,unitIndex);if(!byte(unit.activeByte))throw Error('Original destination active byte required');if(!unit.activeByte)return false;
 const transaction=transactionFor(state,id),definition=call(providers,'unitDefinition',unit.definitionIndex),binding=bindingFor(definition,ruleIndex);
 call(providers,'sinkDefinition',binding.sinkIndex);
 const transport=call(providers,'transportDefinition',transaction.entryIndex);definitionByte(transport);
 if(binding.actionRuleIndex>=0){
  let index=cacheFor(unit,ruleIndex).instanceIndex;if(index<0)index=createBinding(state,unit,unitIndex,ruleIndex,binding.actionRuleIndex,providers);
  if(index>=0){
   const global=unit.ruleInstances?.[index];if(!signed(global))throw Error('Original bound global rule index required');const rule=call(providers,'ruleDefinition',global);
   if(!transport.transferInventoryByte)unit.boundTransaction=id;
   const allowed=call(providers,'ruleEligible',unit,global,rule,state);unit.boundTransaction=-1;if(typeof allowed!=='boolean')throw Error('Original delivery-rule eligibility result required');if(!allowed)return false;
  }
 }
 if(transport.transferInventoryByte){const rows=binRows(transaction,providers),count=rows.length;for(let i=0;i<count;i++){const row=bin(rows[i]),target=unitBin(unit,row.index,providers);if(target===null||((row.amount+target.amount)|0)>target.capacity)return false;}}
 return true;
}

// Complete logical control/resource flow of 005df580. A delivery return value
// reports a changed transaction generation, not acceptance or an invented trip
// outcome. Journal failure does not roll back native mutations/notifications.
export function nativeCoreDeliver(state,id,unitIndex,ruleIndex,providers){
 entry(state,id,unitIndex,ruleIndex);if(state.busy)return false;
 const generation=state.transactionGenerations?.[id],unitGeneration=state.unitState574?.[unitIndex];if(!word(generation)||!word(unitGeneration))throw Error('Original transaction stamp/unit +574 storage required');
 const transaction=transactionFor(state,id),unit=unitFor(state,unitIndex),definition=call(providers,'unitDefinition',unit.definitionIndex);
 command(state,0x1c,id,0);nativeRoadJournalWord(state.stream,unitIndex,0);nativeRoadJournalWord(state.stream,ruleIndex,0);
 guard(state,()=>observers(state,'deliveryObservers',[transaction,id,unitIndex,ruleIndex]));
 const binding=bindingFor(definition,ruleIndex);let instance=-1;
 if(binding.actionRuleIndex>=0){instance=cacheFor(unit,ruleIndex).instanceIndex;if(instance<0)instance=createBinding(state,unit,unitIndex,ruleIndex,binding.actionRuleIndex,providers);}
 const transport=call(providers,'transportDefinition',transaction.entryIndex);definitionByte(transport);
 if(transport.transferInventoryByte){
  const rows=binRows(transaction,providers),count=rows.length;
  for(let i=0;i<count;i++){const row=bin(rows[i]),target=unitBin(unit,row.index,providers);if(target===null)continue;if(!word(unit.binChanges))throw Error('Original unit resource change counter required');target.amount=(target.amount+row.amount)|0;unit.binChanges=(unit.binChanges+1)>>>0;if(target.amount<0||target.amount>target.capacity)state.status400=5;}
 }
 if(instance>=0){
  if(!transport.transferInventoryByte)unit.boundTransaction=id;
  call(providers,'executeUnitRule',unitIndex,instance);
  const current=unitFor(state,unitIndex);if(!signed(current.boundTransaction))throw Error('Original pending unit transaction required');
  if(current.boundTransaction>=0){if(providers.requestCompletion!==undefined)call(providers,'requestCompletion',current.boundTransaction);else nativeQueueCoreTransactionCompletion(state,current.boundTransaction);command(state,0x26,unitIndex,0);current.boundTransaction=-1;}
 }
 if(transport.transferInventoryByte){if(providers.requestCompletion!==undefined)call(providers,'requestCompletion',id);else nativeQueueCoreTransactionCompletion(state,id);}
 const currentGeneration=state.unitState574?.[unitIndex];if(!word(currentGeneration))throw Error('Original current unit +574 word required');
 if(currentGeneration===unitGeneration&&cacheFor(unitFor(state,unitIndex),ruleIndex).targetIndex>=0){if(providers.refreshUnitSinks!==undefined)call(providers,'refreshUnitSinks',unitIndex,false);else nativeRefreshCoreUnitSinks(state,unitIndex,false,providers);}
 const current=state.transactionGenerations?.[id];if(!word(current))throw Error('Original current transaction generation required');return current!==generation;
}
