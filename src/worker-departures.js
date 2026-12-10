import{countBinRule,runBinRule,INT32_MAX}from'./bin-rules.js';
import{specializeUnitRule}from'./unit-rules.js';
import{createTransactionInventory}from'./transactions.js';
import{validateUnitEvents,prepareUnitEvents,emitUnitEvents}from'./unit-events.js';
import{NativeGenerationPool}from'./zoning-pools.js';
import{nativeInitializeTransactionReference}from'./transaction-source-reference.js';
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const families={
 car:{ids:new Set(['751b1a2c','751b1a2d','751b1a2e']),transport:0x66b91bdf,handler:0x54abdf8c,failCount:0,failRule:0},
 pedestrian:{ids:new Set(['978b279d','978b279e','978b279f']),transport:0x8e375d1c,handler:0xe7565405,failCount:1,failRule:0x616feaa6},
};
function program(source,context,family){
 const config=families[family];if(!config)throw Error('Unsupported original worker departure family');
 const rule=specializeUnitRule(source,context),r=rule.raw;
 if(!config.ids.has(rule.id)||!Array.isArray(r)||r.length!==36||!r.every(uint)||r[0]!==parseInt(rule.id,16)||r[1]!==0x02810000||
    r[13]!==0xffffffff||r[12]||r[14]||r[17]||r.slice(26,31).some(Boolean)||rule.fromBinCount||rule.localControl||rule.controlTailWords?.some(Boolean)||rule.propertyOperations?.length||
    rule.transportId!==config.transport||r[34]!==rule.transportId||rule.handlerId!==config.handler||r[35]!==rule.handlerId||
    r[15]!==rule.minApply||r[16]!==rule.maxApply||r[32]!==rule.agentTests?.length||r[33]!==rule.transports?.length||
    rule.onSuccessRule!==r[19].toString(16).padStart(8,'0')||rule.onFailRule!==r[23].toString(16).padStart(8,'0')||r[18]!==1||r[19]!==0xc8d1eeea||r[22]!==config.failCount||r[23]!==config.failRule||
    !rule.scopes||['local','nearby','map','global'].some(scope=>!Array.isArray(rule.scopes[scope]))||rule.scopes.map.length)
  throw Error('Unsupported original worker departure program');
 if(!context.local||!context.global||context.local===context.global||'agent'in context||['local','global'].some(scope=>typeof context[scope].get!=='function'))throw Error('Independent native worker source/global inventories required');
 validateUnitEvents(rule);return rule;
}
const binRule=(rule,scope,minApply=0,maxApply=0)=>({id:rule.id,operations:rule.scopes[scope],minApply,maxApply,fromBinCount:0});
function eligibility(rule,context,definitions,canReach){
 if(typeof canReach!=='function')throw Error('Registered native worker reachability provider required');
 const prototype=createTransactionInventory(definitions,rule.transportId);
 let count=INT32_MAX;
 for(const scope of['local','global']){
  const result=countBinRule(binRule(rule,scope),context[scope]);
  if(!result.count)return{count:0,reason:result.reason,scope};
  count=Math.min(count,result.count);
 }
 // 0061cf50 verifies the fresh prototype once. Flag 00010000 means its
 // positive capacity result does not limit the number of separate transactions.
 if(!countBinRule(binRule(rule,'nearby'),prototype.bins).count)return{count:0,reason:'transaction-capacity'};
 if(count<rule.minApply)return{count:0,reason:'minimum'};
 if(rule.maxApply>0)count=Math.min(count,rule.maxApply);
 const reachable=canReach(rule,context);
 if(typeof reachable!=='boolean')throw Error('Native worker reachability must be explicit');
 return reachable?{count,reason:'ready'}:{count:0,reason:'agent-tests'};
}
function countFamilyDeparture(family,source,context,{definitions,canReach}={}){
 const rule=program(source,context,family);return eligibility(rule,context,definitions,canReach);
}
// Original generation allocator semantics: fresh slots start at generation0;
// release makes them odd, and LIFO reuse increments them back to even.
export function createWorkerTransactionQueue(){
 return{generations:new NativeGenerationPool(),transactions:new Map(),queue:[]};
}
// 006201e0 -> 0061e6f0 -> 005db460 -> 005db360, for the three intact W1 car
// departure records. This fulfills their combined create/load/send operations;
// Action flags remain intact; this API applies their combined operations directly.
// Scheduling, native reachability internals and post-success continuation remain
// the caller's responsibility, as do actor creation, movement and delivery.
function runFamilyDeparture(family,source,context,{definitions,canReach,sourceUnit,sourceStamp,sourceRuleIndex,pool,maximumTransactions=4096,creation}={}){
 const rule=program(source,context,family);
 if(!Number.isInteger(sourceUnit)||sourceUnit<0||sourceUnit>INT32_MAX||!uint(sourceStamp)||!Number.isInteger(sourceRuleIndex)||sourceRuleIndex<0||sourceRuleIndex>INT32_MAX||!pool||!(pool.transactions instanceof Map)||!Array.isArray(pool.queue)||
    !(pool.generations instanceof NativeGenerationPool)||!Number.isInteger(maximumTransactions)||maximumTransactions<1||maximumTransactions>4096)
  throw Error('Native worker source and owned transaction queue required');
 if(creation!==undefined&&(!creation||!Number.isInteger(creation.entryIndex)||creation.entryIndex<0||creation.entryIndex>INT32_MAX||!uint(creation.tick)||!Array.isArray(creation.position)||creation.position.length!==3||!creation.position.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)))))throw Error('Original transaction entry index, creation tick and source-unit position required');
 const result=eligibility(rule,context,definitions,canReach),count=result.count;
 const events=prepareUnitEvents(rule,!!count,count,context);
 if(!count){emitUnitEvents(events,rule,false,0,context);return{...result,ok:false,applied:0,transactions:[],changes:[],events,nextRule:rule.onFailRule,nextCount:rule.raw[22]};}
 if(count>maximumTransactions)throw Error('Native worker departure exceeds browser transaction budget');
 // Preflight a private allocator snapshot before consuming source resources.
 const generations=new NativeGenerationPool(pool.generations.snapshot());generations.preflight(count);
 const pending=[];
 for(let i=0;i<count;i++){
  const handle=generations.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16);
  if(pool.transactions.has(id))throw Error('Native worker transaction identity already owned');
  const transaction=createTransactionInventory(definitions,rule.transportId);
  const loaded=runBinRule(binRule(rule,'nearby',1,1),transaction.bins);
  if(!loaded.ok)throw Error('Native worker prototype failed its preflight load');
  pending.push(nativeInitializeTransactionReference({...transaction,id,stamp,sourceRuleIndex,rule:rule.id,...(creation?{entryIndex:creation.entryIndex,createdTick:creation.tick,position:creation.position.map(Math.fround)}:{})},{slot:sourceUnit,stamp:sourceStamp}));
 }
 const changes=[];
 for(const scope of['local','global']){
  const write=runBinRule(binRule(rule,scope,count,count),context[scope]);
  changes.push(...(write.changes??[]).map(change=>({...change,scope})));
  if(!write.ok)throw Error('Native worker source changed after eligibility');
 }
 for(const transaction of pending){
  pool.transactions.set(transaction.id,transaction);
  pool.queue.push({kind:0,transaction:transaction.id,stamp:transaction.stamp,ruleIndex:-1,targetUnit:-1,targetStamp:0});
 }
 pool.generations=generations;
 emitUnitEvents(events,rule,true,count,context);
 return{ok:true,applied:count,transactions:pending,changes,events,nextRule:rule.onSuccessRule,nextCount:rule.raw[18]};
}

// Both original families use the intact combined action 02810000 and the
// same 006201e0/0061e6f0 arithmetic/create/load/send owners. The fixed family
// table preserves different handler identities and failure continuations;
// no caller-supplied flags or transport substitutions enter this executor.
export function nativeWorkerDepartureFamily(family){
 if(!Object.hasOwn(families,family))throw Error('Unsupported original worker departure family');
 return Object.freeze({count:(source,context,options)=>countFamilyDeparture(family,source,context,options),run:(source,context,options)=>runFamilyDeparture(family,source,context,options)});
}
const carDeparture=nativeWorkerDepartureFamily('car');
export const countWorkerDeparture=carDeparture.count;
export const runWorkerDeparture=carDeparture.run;
