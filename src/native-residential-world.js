import {placeFreshNativeResidence} from './native-residential-lifecycle.js';
import {nativeResidentialConstructionContext,runNativeResidentialConstruction} from './native-residential-construction.js';
import {createTransactionInventory} from './transactions.js';
import {nativeSendRuleTransaction,nativeQueueBoundRuleTransaction} from './residential-construction-actions.js';
import {nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {nativeCoreCanDeliver,nativeCoreDeliver} from './core-transaction-delivery.js';
import {nativeInitializeSignalTransport,nativeUpdateSignalTransport,nativeRegisterSignalReceiver,nativeUnregisterSignalReceiver} from './signal-transport.js';
import {nativeConstructCommonAgent,nativeInitializeCarCommonAgent,nativeResetCommonAgent} from './car-common-initialization.js';
import {nativeAdvanceTransportLifetime} from './transport-lifetime-advance.js';
import {NativeGenerationPool} from './zoning-pools.js';
import {nativeInitializeTransactionReference} from './transaction-source-reference.js';
import {commonAgentInitialPosition,commonAgentInitialDirection} from './worker-runtime.js';
const defaults={position:commonAgentInitialPosition,direction:commonAgentInitialDirection},index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const key=ref=>{if(!Number.isInteger(ref?.slot)||ref.slot< -1||ref.slot>0x7fffffff||!word(ref.stamp))throw Error('Actual native Unit reference required');return ref.slot+':'+ref.stamp;};
const ref10=transaction=>{const ref=transaction?.reference10;if(!Array.isArray(ref)||ref.length!==2)throw Error('Original transaction target reference10 required');return{slot:ref[0],stamp:ref[1]};};
const required=['resolveHandler','ruleIndex','ruleForIndex','sinkIndex','sink','entryIndex','speedDefinition','unitForReference','unitPosition','registerUnit','resetRejectedUnit','contextServices','coreDeliveryProviders','dispatchDeferred','dispatchUnitEvents','failTransaction','unitChanged'];

// Selected residential lifecycle owner over the SAME City trees, UnitPool,
// native core/transaction pool and common table used by transport handlers.
// Registry/sink registration, Unit events and cancellation stay real registered
// owners. The class owns no timer and cannot create immigration or workers.
export class NativeResidentialWorld{
 constructor({city,creation,construction,core,pool,sharedRandom,commonRecords,owners}){
  if(!city?.nativeUnits?.pool||!city.nativeGlobals||!city.nativeMaps||creation?.format!==1||construction?.format!==1||!core||!(pool?.generations instanceof NativeGenerationPool)||!(pool.transactions instanceof Map)||!Array.isArray(pool.queue)||!(commonRecords instanceof Map)||!word(sharedRandom?.word)||required.some(name=>typeof owners?.[name]!=='function'))throw Error('Actual residential City/core/pool/registry owners required');
  if(core.transactions!==pool.transactions||core.deferred!==pool.queue||core.transactionPool!==pool.generations||!Array.isArray(core.handlers)||!Array.isArray(core.completionHandlers))throw Error('Residential world must share actual native core transaction ownership');
  if(core.unitState574!==city.nativeUnits.pool.stamps574||core.unitState584!==city.nativeUnits.pool.stamps584)throw Error('Residential core must share actual Unit lifetime storage');
  const handlerIndex=owners.resolveHandler(0x34f64dcd);if(!index(handlerIndex))throw Error('Original Signal handler registry index required');
  if(core.handlers[handlerIndex]!==undefined||core.completionHandlers[handlerIndex]!==undefined)throw Error('Original Signal handler already has an owner');
  Object.assign(this,{city,creation,construction,core,pool,random:sharedRandom,owners,receivers:new Map(),handlerIndex});
  const initialized=[];this.signal={records:commonRecords,initialized,active:initialized,delivered:0,advanced:0};
  this.signalProviders=this.makeSignalProviders();core.handlers[handlerIndex]=(id,transaction)=>this.startSignal(id,transaction);core.completionHandlers[handlerIndex]=id=>nativeResetCommonAgent(this.signal,id,defaults);
 }
 transactionReference(id){const tx=this.pool.transactions.get(id);return tx?{slot:id,stamp:tx.stamp}:null;}
 resolveTransaction(ref){return ref&&this.pool.transactions.get(ref.slot)?.stamp===ref.stamp?ref.slot:-1;}
 registerSignalReceiver(reference,receiver){return nativeRegisterSignalReceiver(this.receivers,key(reference),receiver);}
 unregisterSignalReceiver(reference,receiver){return nativeUnregisterSignalReceiver(this.receivers,key(reference),receiver);}
 makeSignalProviders(){return{
  initializeCommon:(id,tx)=>nativeInitializeCarCommonAgent(this.signal,id,tx,{rule:this.owners.ruleForIndex(tx.sourceRuleIndex),definitionForEntry:index=>this.owners.speedDefinition(index),sinkIndex:id=>this.owners.sinkIndex(id),transactionReference:id=>this.transactionReference(id),resolveTransactionReference:ref=>this.resolveTransaction(ref),randomState:this.random}),
  sourceReceivers:tx=>{const ref=ref10(tx);return this.receivers.get(key(ref))??null;},
  transaction:id=>this.pool.transactions.get(id),sourceUnit:tx=>this.owners.unitForReference(ref10(tx)),sink:id=>this.owners.sink(id),
  canDeliver:(...args)=>nativeCoreCanDeliver(this.core,...args,this.owners.coreDeliveryProviders(this)),deliver:(...args)=>nativeCoreDeliver(this.core,...args,this.owners.coreDeliveryProviders(this)),
  advanceDestination:(id,common)=>nativeAdvanceTransportLifetime(id,common,{ruleForTransaction:id=>this.owners.ruleForIndex(this.pool.transactions.get(id).sourceRuleIndex),sinkIndex:id=>this.owners.sinkIndex(id),randomState:this.random,complete:id=>nativeQueueCoreTransactionCompletion(this.core,id),fail:id=>this.owners.failTransaction(id)}),
 };}
 startSignal(id,transaction){
  if(this.pool.transactions.get(id)!==transaction||transaction.handler!==0x34f64dcd)throw Error('Actual owned Signal transaction required');
  if(!this.signal.records.has(id))this.signal.records.set(id,nativeConstructCommonAgent(defaults));
  return nativeInitializeSignalTransport(this.signal,id,transaction,this.signalProviders);
 }
 services(lotId,{creationTick=this.core.word17a0,fresh=false}={}){
  const record=this.city.nativeUnits.lots.get(lotId),root=record?.root;if(!record||!word(creationTick))throw Error('Actual residential lot and native core tick required');
  const unit=()=>{const reference=root.runtime?.reference;if(!reference||this.city.nativeUnits.pool.resolve(reference)<0)throw Error('Live owned native residential Unit required');const value=this.core.units?.[reference.slot];if(!value)throw Error('Original registered residential core Unit required');return value;};
  return{...this.owners.contextServices(lotId),fresh,creationTick,currentStamp:slot=>this.city.nativeUnits.pool.stamp574(slot),
   beforeCreation:(root,runtime)=>this.owners.registerUnit(lotId,runtime.reference,this),resetRejectedUnit:(reference,record)=>this.owners.resetRejectedUnit(reference,record),
   boundTransaction:()=>{const id=unit().boundTransaction;return id<0?null:this.pool.transactions.get(id);},setBoundTransaction:transaction=>{unit().boundTransaction=transaction?.id??-1;},
   requestCompletion:id=>nativeQueueCoreTransactionCompletion(this.core,id),createTransaction:(resource,rule)=>{
    const reference=root.runtime.reference,entryIndex=this.owners.entryIndex(resource);if(!index(entryIndex)||this.city.nativeUnits.pool.resolve(reference)<0)throw Error('Original construction entry and source Unit required');
    const position=this.owners.unitPosition(reference.slot);if(!Array.isArray(position)||position.length!==3||!position.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n))))throw Error('Original construction source position required');
    const definitions=this.owners.transactionDefinitions?this.owners.transactionDefinitions(resource):this.construction;
    const inventory=createTransactionInventory(definitions,resource),handle=this.pool.generations.allocate(),id=parseInt(handle.slice(8),16),stamp=parseInt(handle.slice(0,8),16),transaction=nativeInitializeTransactionReference({...inventory,id,stamp,entryIndex,sourceRuleIndex:-1,position:position.map(Math.fround),createdTick:this.core.word17a0,handlerIndex:-1},reference);
    if(this.pool.transactions.has(id))throw Error('Construction transaction slot is already owned');this.pool.transactions.set(id,transaction);this.core.transactionGenerations[id]=stamp;return transaction;
   },
   sendTransaction:(id,rule)=>nativeSendRuleTransaction(this.core,id,this.owners.ruleIndex(rule.id),rule),forwardTransaction:(id,rule)=>nativeQueueBoundRuleTransaction(this.core,id,root.runtime.reference.slot,this.owners.ruleIndex(rule.id)),
  };
 }
 place(lotId,creationTick){return placeFreshNativeResidence(this.city,lotId,this.creation,this.construction,this.services(lotId,{fresh:true,creationTick}));}
 ruleContext(lotId){return nativeResidentialConstructionContext(this.city,lotId,this.creation,this.construction,this.services(lotId)).context;}
 runRule(lotId,root){const result=runNativeResidentialConstruction(this.city,lotId,this.creation,this.construction,root,this.services(lotId));this.owners.unitChanged(lotId,result);return result;}
 runPeriodicRoot(lotId,root){const asset=this.city.nativeUnits.lots.get(lotId)?.asset;if(this.construction.assets[asset]?.periodic.some(row=>row.rule===root))return this.runRule(lotId,root);if(typeof this.owners.runPeriodicRoot==='function')return this.owners.runPeriodicRoot(lotId,root,this);throw Error('Original attached residential periodic root required');}
 dispatchDeferred(){return this.owners.dispatchDeferred(this);}
 dispatchUnitEvents(){return this.owners.dispatchUnitEvents(this);}
 stepSignals(delta){return nativeUpdateSignalTransport(this.signal,delta,this.signalProviders);}
}
