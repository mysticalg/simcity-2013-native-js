import {specializeUnitRule,countUnitRule,runUnitRule,AGENT_RESOURCE_FLAG} from './unit-rules.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';
import {prepareUnitPropertyView,applyUnitPropertyView} from './unit-property-views.js';
const index=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const intakeForwards=new Set(['20d78be6','4c5406bc','55e19e45','6415d96f','9be6f3d6','a4376674','a4376676','a4376677','b03bf664','b03bf665','b03bf666','b66be67f','bfce85b5','c239d424','c239d425','c239d427','cd01bc7c','d5f45505']);
const starts=new Set(['427e0347','427e0344','427e0346','846eb953']),forwards=new Set(['f1495c9b','f1495c98','f1495c9a',...intakeForwards]),finishes=new Set(['ba30f7ba','ba30f7b9','ba30f7bb','b1f50a4b','b2d5ad38','8cd053f2']);
export const nativeResidentialIntakeAction=rule=>intakeForwards.has(rule?.id);
function validate(rule){
 const expected=rule?.id==='846eb953'?0x00800000:starts.has(rule?.id)?0x00800001:forwards.has(rule?.id)?0x01000000:finishes.has(rule?.id)?0x03000000:null;
 if(expected===null||rule.raw?.length!==36||rule.raw[1]!==expected||rule.minApply!==1||rule.maxApply!==1||rule.agentTests?.length||rule.scopes?.map?.length||rule.scopes?.global?.length||rule.raw[17]||rule.raw.slice(26,30).some(Boolean)||rule.raw[33]!==rule.transports?.length||rule.raw[34]!==rule.transportId||rule.raw[35]!==rule.handlerId)throw Error('Unsupported original residential construction action');
 return expected;
}
function prepared(source,context,services){
 const flags=validate(source),bound=services.boundTransaction();
 if(bound!==null&&(!index(bound?.id)||bound.id<0||typeof bound.bins?.get!=='function'))throw Error('Owned native bound construction transaction required');
 const scope=Object.create(context);Object.defineProperty(scope,'localFlags',{get:()=>context.localFlags,set:value=>{context.localFlags=value;}});if(finishes.has(source.id)&&bound!==null)scope.agent=bound.bins;
 const rule=specializeUnitRule(source,scope),program=structuredClone(rule);
 // The dedicated action owner below fulfills the original create/send/bound
 // flags. The existing interpreter performs the remaining intact resource and
 // flag program against the same owned bins, never an invented population.
 program.raw[1]=finishes.has(rule.id)?AGENT_RESOURCE_FLAG:0;
 program.raw[30]=0;program.raw[33]=0;program.raw[34]=0;program.raw[35]=0;
 program.transportId=0;program.handlerId=0;program.transports=[];
 program.raw[21]=0;program.raw[25]=0;program.successEvents=[];program.failureEvents=[];
 if(!starts.has(rule.id)&&bound===null)return{rule,program,scope,bound,result:{count:0,reason:'missing-bound-transaction'},flags};
 const counted=countUnitRule(program,scope);
 //00606fe0 returns native -1 for a passing wholly non-consuming check. When
 // every scope remains unlimited,006201e0 returns true with application0,
 // before its configured minimum/maximum clamp. Constructor/flags/send still
 // run outside0061e6f0's positive-count resource loop.
 const unlimited=(starts.has(rule.id)||intakeForwards.has(rule.id))&&counted.count>0&&program.scopes.local.every(op=>op.output<0||op.input===0&&op.output===0);
 return{rule,program,scope,bound,result:{...counted,count:unlimited?0:counted.count,eligible:counted.count>0},flags};
}
function interfaces(services){if(!services||typeof services.boundTransaction!=='function'||typeof services.setBoundTransaction!=='function')throw Error('Original construction transaction binding owner required');}
export function countResidentialConstructionRule(source,context,services){interfaces(services);return prepared(source,context,services).result;}

// Source 006201e0 ->0061e6f0 action branches for the twelve original
// construction programs and the verified846EB953 removal Signal. Allocation,
// startup and forwarding are the actual
// registered owners. A forward is005db530 kind3, not005db460 startup.
export function runResidentialConstructionRule(source,context,services){
 interfaces(services);const value=prepared(source,context,services),{rule,program,scope,result}=value;
 const eligible=result.eligible??!!result.count,events=prepareUnitEvents(rule,eligible,result.count,context);
 if(!eligible){emitUnitEvents(events,rule,false,0,context);return{...result,ok:false,applied:0,events,nextRule:rule.onFailRule,nextCount:rule.raw[22]};}
 const propertyView=prepareUnitPropertyView(rule,context);
 for(const method of starts.has(rule.id)?['createTransaction','requestCompletion','sendTransaction']:['forwardTransaction'])if(typeof services[method]!=='function')throw Error('Original construction action owner required: '+method);
 let transaction=value.bound;
 if(starts.has(rule.id)){
  if(transaction!==null)services.requestCompletion(transaction.id);
  transaction=services.createTransaction(rule.transportId,rule);
  if(!index(transaction?.id)||transaction.id<0||transaction.entry!==rule.transportId||typeof transaction.bins?.get!=='function')throw Error('Original declared construction transaction allocation required');
  services.setBoundTransaction(transaction);
 }
 if(result.count===0){program.scopes.local=[];program.raw[4]=0;}
 const applied=runUnitRule(program,scope);if(!applied.ok)throw Error('Native construction resource state changed after eligibility');
 let transferred;
 if(starts.has(rule.id)){transferred=services.sendTransaction(transaction.id,rule);if(typeof transferred!=='boolean')throw Error('Original transaction send result required');}
 else{services.forwardTransaction(transaction.id,rule);transferred=true;}
 if(transferred)services.setBoundTransaction(null);
 applyUnitPropertyView(propertyView,context);emitUnitEvents(events,rule,true,result.count,context);
 return{...applied,applied:result.count,events,transaction,transferred,nextRule:rule.onSuccessRule,nextCount:rule.raw[18]};
}

// Complete005db460 and005db360 logical record writes. The default handler
// lookup belongs to005dac10; explicit overrides preserve their original IDs.
export function nativeSendRuleTransaction(state,id,sourceRuleIndex,rule,{defaultHandler}={}){
 const transaction=state?.transactions?.get(id);
 if(!index(id)||id<0||!index(sourceRuleIndex)||sourceRuleIndex<0||!transaction||!index(transaction.sourceRuleIndex)||!index(transaction.entryIndex)||!uint(rule?.handlerId)||!Number.isInteger(state.suppressDeferredByte)||state.suppressDeferredByte<0||state.suppressDeferredByte>255)throw Error('Original transaction send state required');
 if(transaction.sourceRuleIndex>=0||transaction.entryIndex<0)return false;
 transaction.sourceRuleIndex=sourceRuleIndex;transaction.handler=rule.handlerId;
 if(!transaction.handler){if(typeof defaultHandler!=='function')throw Error('Original default transport handler lookup required');const handler=defaultHandler(transaction.entryIndex);if(!uint(handler))throw Error('Original default transport handler required');if(handler)transaction.handler=handler;}
 if(!state.suppressDeferredByte){const stamp=state.transactionGenerations?.[id];if(!uint(stamp)||!Array.isArray(state.deferred)||state.deferred.length>=100000)throw Error('Original transaction startup queue required');state.deferred.push({kind:0,transaction:id,stamp,ruleIndex:-1,targetUnit:-1,targetStamp:0});}
 return true;
}
export function nativeQueueBoundRuleTransaction(state,id,targetUnit,ruleIndex){
 if(!index(id)||id<0||!index(targetUnit)||!index(ruleIndex)||!Number.isInteger(state?.suppressDeferredByte)||state.suppressDeferredByte<0||state.suppressDeferredByte>255)throw Error('Original bound transaction forward state required');
 if(state.suppressDeferredByte)return;
 const stamp=state.transactionGenerations?.[id],targetStamp=targetUnit<0?0:state.unitState584?.[targetUnit];
 if(!uint(stamp)||!uint(targetStamp)||!Array.isArray(state.deferred)||state.deferred.length>=100000)throw Error('Original bound transaction stamped queue required');
 state.deferred.push({kind:3,transaction:id,stamp,ruleIndex,targetUnit,targetStamp});
}
