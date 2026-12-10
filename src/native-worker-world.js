import {createWorkerTransactionQueue,runWorkerDeparture,countWorkerDeparture} from './worker-departures.js';
import {nativeDispatchTransactionQueue,nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {nativeStartCoreTransaction} from './core-transaction-start.js';
import {nativeCompleteCoreTransaction} from './core-transaction-completion.js';
import {nativeStartTransportHandler} from './transport-handler-start.js';
import {nativeCompleteCarHandler} from './transport-handler-completion.js';
import {nativeConstructCommonAgent,nativeInitializeCarCommonAgent,nativeResetCommonAgent} from './car-common-initialization.js';
import {nativeGetOrCreateCarActor} from './car-actor-storage.js';
import {nativeAllocateCarActorStorage} from './car-actor-allocation.js';
import {nativeResetCarActor} from './car-actor-state.js';
import {nativePrepareStartingCar} from './car-actor-preparation.js';
import {nativeAdmitQueuedCar} from './car-road-admission.js';
import {nativeReleaseCarExternalRoute,nativeRemovePrivateCarQueue,nativeRemovePublicCarQueue,nativeDestroyCarActor} from './car-actor-completion.js';
import {nativeSceneVisualRandomWord} from './scene-visual-random.js';
import {nativeVehicleWorldFrame} from './vehicle-world-frame.js';
import {nativeTransportHandlerFrame} from './transport-handler-frame.js';
import {nativeVehicleStepSchedule} from './vehicle-step-schedule.js';
import {commonAgentInitialPosition,commonAgentInitialDirection,carActorSourceReference,carActorConstructorRouteOrigin,carActorResetRouteOrigin,carPrivateQueueResetReference,coreTransactionResetPosition} from './worker-runtime.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
const required=(object,names,label)=>{if(!object||names.some(key=>typeof object[key]!=='function'))throw Error('Original '+label+' consumers required: '+names.filter(key=>typeof object?.[key]!=='function').join(','));};
const commonDefaults={position:commonAgentInitialPosition,direction:commonAgentInitialDirection};
const constructorDefaults={sourceReference:carActorSourceReference,routeOrigin:carActorConstructorRouteOrigin};
const actorDefaults={sourceReference:carActorSourceReference,routeOrigin:carActorResetRouteOrigin};
function speedDefinition(catalog,key){
 const entry=catalog?.entries?.[key];if(!entry)throw Error('Original transport entry properties required');
 const read=key=>{const row=entry[key];if(row?.type!==13||row.flags&0x30||!Number.isFinite(row.value)||!Number.isFinite(Math.fround(row.value)))throw Error('Recovered original scalar speed/variance required');return Math.fround(row.value);};
 return {maxSpeed:read('maxSpeed'),speedVariance:read('speedVariance')};
}

// City-owned adapter around the recovered original operations. It does not
// manufacture a home intake, job registration, flag, destination, road answer,
// travel clock or movement default. A root action must supply its real source
// inventory/reference; core, unit, road and event interfaces remain their owners.
export class NativeWorkerWorld{
 constructor({definitions,rules,shapeCatalog,shapes,entryKeys,sinkIds,sharedRandom,owners,core,pool=createWorkerTransactionQueue(),sceneCore,roadWorld,unitPathState,admissionState,binIndexSize}){
  if(definitions?.format!==1||!rules||!Array.isArray(shapes)||!Array.isArray(entryKeys)||!entryKeys.length||entryKeys.length!==shapes.length||!Array.isArray(sinkIds)||!sinkIds.every(word)||new Set(sinkIds).size!==sinkIds.length||!word(sharedRandom?.word)||!(pool?.transactions instanceof Map)||!Array.isArray(pool.queue)||!core||!Array.isArray(core.handlers)||!Array.isArray(core.completionHandlers)||typeof binIndexSize!=='function'||!roadWorld?.graph||!(unitPathState?.sourceStates instanceof Map))throw Error('Actual native worker registries, shared state, core and road ownership required');
  required(owners,['resolveHandler','unitStamp','canReach','transactionUnit','unitReference','unitForIndex','unitForReference','resolveUnitScene','resolveUnitSceneForUnit','entryProperties','resolveEntry','sinkForIndex','notifySink','transactionUnitIndex','visualUnitForIndex','consumeSpawnPose','resourceIdentity','contextForSink','reservationCounter','notifyRouteChange'],'worker world');
  this.definitions=definitions;this.rules=rules;this.shapes=shapes;this.entryKeys=[...entryKeys];this.sinkIds=[...sinkIds];this.sinkIndices=new Map(sinkIds.map((id,index)=>[id,index]));this.entryDefinitions=entryKeys.map(key=>speedDefinition(shapeCatalog,key));this.random=sharedRandom;this.owners=owners;this.core=core;this.pool=pool;this.sceneCore=sceneCore;this.roadWorld=roadWorld;this.unitPathState=unitPathState;this.admissionState=admissionState;this.binIndexSize=binIndexSize;
  if(core.transactions?.size&&core.transactions!==pool.transactions||core.deferred?.length&&core.deferred!==pool.queue)throw Error('Existing native core inventory/queue ownership cannot be replaced');
  this.actors=new Map();this.visualRows=new Map();this.visualEntries=new Map();this.sinkNotifications=new Map();this.handler={identity30:0x54abdf8c,records:new Map(),initialized:[],active:[],entries:entryKeys.map(()=>({count:0,ids:[]}))};this.core.transactions=pool.transactions;this.core.deferred=pool.queue;this.syncPool();
  if(admissionState)admissionState.entries=this.handler.entries;
  this.preparation=this.makeProviders();this.routeManager={vehicleActors:this.actors,pendingIds:[],routeOrigin:carActorResetRouteOrigin};
 }
 syncPool(){this.core.transactionPool=this.pool.generations;if(!Array.isArray(this.core.transactionGenerations))throw Error('Original core transaction lifetime storage required');for(const[id,tx]of this.pool.transactions)this.core.transactionGenerations[id]=tx.stamp;}
 reference(id){const tx=this.pool.transactions.get(id);return tx?{slot:id,stamp:tx.stamp}:null;}
 resolve(ref){return ref&&this.pool.transactions.get(ref.slot)?.stamp===ref.stamp?ref.slot:-1;}
 makeProviders(){
  const p={...this.owners,unitPathState:this.unitPathState,
   getActor:id=>this.actors.get(id)??null,getBaseActor:id=>this.actors.get(id)??null,getCommon:id=>this.handler.records.get(id),requestRemoval:id=>nativeQueueCoreTransactionCompletion(this.core,id),
   getOrCreateActor:id=>nativeGetOrCreateCarActor(this,id,{constructorDefaults,allocateActorStorage:nativeAllocateCarActorStorage}),
   resetBaseActor:actor=>nativeResetCarActor(actor,actorDefaults,this.owners),shapeForEntry:index=>this.shapes[index],
   transactionReference:id=>this.reference(id),resolveTransactionReference:ref=>this.resolve(ref),
   transactionForId:id=>{const tx=this.pool.transactions.get(id);if(!tx)return null;return {bins:[...tx.bins.bins].map(([resource,bin])=>({index:this.owners.resourceIndex(resource),amount:bin.amount,capacity:bin.capacity}))};},
   registerVisual:(id,entry,sink)=>{if(!this.visualRows.has(id))this.visualRows.set(id,{field0:nativeSceneVisualRandomWord(this.random)});this.visualEntries.set(id,entry);this.sinkNotifications.set(id,sink);this.owners.registerVisual?.(id,entry,sink);},
   setSceneEntry:(id,entry)=>{if(!index(entry)||entry>=this.entryKeys.length)throw Error('Unsupported actual car appearance entry');this.visualEntries.set(id,entry);this.owners.setSceneEntry?.(id,entry);},
   notifySink:(id,sink)=>{this.sinkNotifications.set(id,sink);this.owners.notifySink(id,sink);},
   unregisterScene:id=>{this.visualRows.delete(id);this.visualEntries.delete(id);this.sinkNotifications.delete(id);this.owners.unregisterScene?.(id);},
  };
  return p;
 }
 countDeparture(rule,context){return countWorkerDeparture(rule,context,{definitions:this.definitions,canReach:this.owners.canReach});}
 depart(rule,context,source){
  if(!index(source?.reference?.slot)||!word(source.reference.stamp)||this.owners.unitStamp(source.reference.slot)!==source.reference.stamp)throw Error('Live actual source unit reference required');
  const result=runWorkerDeparture(rule,context,{definitions:this.definitions,canReach:this.owners.canReach,sourceUnit:source.reference.slot,sourceStamp:source.reference.stamp,sourceRuleIndex:source.ruleIndex,pool:this.pool,creation:{entryIndex:source.entryIndex,tick:source.tick,position:source.position}});
  this.syncPool();return result;
 }
 // Registered core handler +28. The common/actor allocation is owned here;
 // derived preparation performs actual typed initialization and registration.
 start(id,transaction){
  if(transaction.handler!==0x54abdf8c||this.pool.transactions.get(id)!==transaction)throw Error('Actual owned car transaction required');
  const rule=this.rules[transaction.rule]??this.owners.ruleForIndex?.(transaction.sourceRuleIndex);
  if(!rule)throw Error('Original registered source rule is required to start this Vehicle transaction');
  if(!this.handler.records.has(id))this.handler.records.set(id,nativeConstructCommonAgent(commonDefaults));
  return nativeStartTransportHandler(this.handler,id,transaction,{
   initializeCommon:(slot,tx)=>nativeInitializeCarCommonAgent(this.handler,slot,tx,{rule,definitionForEntry:index=>this.entryDefinitions[index],sinkIndex:key=>this.sinkIndices.get(key)??-1,transactionReference:value=>this.reference(value),resolveTransactionReference:ref=>this.resolve(ref),randomState:this.random}),
   resetCommon:slot=>nativeResetCommonAgent(this.handler,slot,commonDefaults),requestRemoval:id=>this.preparation.requestRemoval(id),prepare:slot=>nativePrepareStartingCar(this.handler,this.handler.records.get(slot),slot,this.preparation),
  });
 }
 // Actual queued admission is distinct from handler startup. Its limits and
 // resolution/fallback services must come from the recovered live owner.
 admit(id,sourceUnit){
  if(!this.admissionState)throw Error('Original car admission counters/limits required');
  return nativeAdmitQueuedCar(this.admissionState,this.handler.records.get(id),id,sourceUnit,this.preparation);
 }
 // Pending portion0083e5a0 before registry refresh and derived movement.
 // +54..58 (named active by the old startup adapter) is a pending list, not
 // the permanent rendered actor list. Resolve the transaction's CURRENT+10
 // reference here: core forwarding deliberately preserves ORIGINAL+8 source.
 admitPending(){
  const pending=this.handler.active,count=pending.length;for(let i=0;i<count;i++){const id=pending[i];if(id===-1)continue;if(!index(id)||!this.pool.transactions.has(id))throw Error('Original pending live transaction required');const source=this.owners.transactionUnitIndex(id,16);if(!Number.isInteger(source)||source< -1||source>0x7fffffff)throw Error('Original current transaction reference resolution required');this.admit(id,source);}pending.length=0;
 }
 completeHandler(id){
  const cleanup={...this.preparation,commonDefaults,actorDefaults:{sourceReference:carPrivateQueueResetReference},
   releaseExternalRoute:(identity,id)=>nativeReleaseCarExternalRoute(this.routeManager,identity,id,this.owners),
   removePrivateQueue:(id,queue)=>nativeRemovePrivateCarQueue(this.unitPathState,id,queue,cleanup),
   removePublicQueue:(id,queue)=>nativeRemovePublicCarQueue({primary:this.roadWorld.primary,secondary:this.roadWorld.secondary},id,queue,cleanup),
   removeActor:id=>nativeDestroyCarActor(this,id,cleanup),
  };
  return nativeCompleteCarHandler(this.handler,id,cleanup);
 }
 dispatch(){
  this.syncPool();return nativeDispatchTransactionQueue(this.pool.queue,{transactionStamp:id=>this.core.transactionGenerations[id],unitStamp:this.owners.unitStamp,dispatch:[
   id=>nativeStartCoreTransaction(this.core,id,this.pool.transactions.get(id),{resolveHandler:this.owners.resolveHandler}),
   id=>{const size=this.binIndexSize();if(!Number.isInteger(size)||size<0||size>65536)throw Error('Actual registered resource-index table size required');nativeCompleteCoreTransaction(this.core,id,{transactionDefaults:{position:coreTransactionResetPosition,binIndexSize:size}});},
   (id,flag)=>{required(this.owners,['cancelTransaction'],'core cancellation');this.owners.cancelTransaction(id,flag);},
   (id,target,rule)=>{required(this.owners,['deliverTransaction'],'core delivery');this.owners.deliverTransaction(id,target,rule);},
  ]});
 }
 // Bind recovered motion tables/services once their actual City graph owner
 // has initialized them. Missing intervals, waiting or queue services never
 // become permissive default values or a second independent movement clock.
 bindMovement(movement,context,services){
  if(movement?.roadGraph!==this.roadWorld.graph||movement.primary!==this.roadWorld.primary||movement.secondary!==this.roadWorld.secondary)throw Error('Worker movement must own the actual shared City road graph/queues');
  this.movement={movement,context,services};return this;
 }
 step(delta){if(!this.movement)throw Error('Original worker motion table/service owners are not bound');return nativeVehicleWorldFrame({...this.movement,unitPathState:this.unitPathState,providers:this.preparation},delta);}
 // Common handler 0083e5a0 owns admission and refresh before derived
 // dispatcher 007368e0 prepares once and runs bounded movement substeps.
 // The binding supplies the persisted handler revision and source clocks.
 update(delta,frame){
  if(!this.movement)throw Error('Original worker motion table/service owners are not bound');
  required(frame,['privateSourcesDirty','refreshPrivateSources','routeRegistryRevision','refreshRouteContexts','refreshMasks','processContextChanges','prepareMovement','afterMove'],'worker frame');
  if(!word(frame.state?.registryRevision)||typeof frame.state.maskRefreshPending!=='boolean')throw Error('Original worker handler revision and mask state required');
  // Validate the time state before admission can drain pending starts.
  nativeVehicleStepSchedule(delta,frame.time);
  const handlerState=frame.state;
  handlerState.active=this.handler.active;
  let substeps=0;
  const result=nativeTransportHandlerFrame(handlerState,delta,{
   privateSourcesDirty:()=>frame.privateSourcesDirty(),
   refreshPrivateSources:()=>frame.refreshPrivateSources(),
   transactionUnitIndex:(id,offset)=>this.owners.transactionUnitIndex(id,offset),
   admit:(id,unit)=>this.admit(id,unit),
   routeRegistryRevision:()=>frame.routeRegistryRevision(),
   refreshRouteContexts:()=>frame.refreshRouteContexts(),
   refreshMasks:()=>frame.refreshMasks(),
   processContextChanges:()=>frame.processContextChanges(),
   move:elapsed=>{
    const schedule=nativeVehicleStepSchedule(elapsed,frame.time);
    if(schedule.prepareCount)frame.prepareMovement();
    for(const step of schedule.steps){
     frame.time.currentDelta=step.currentDelta;
     frame.time.previousDelta=step.previousDelta;
     this.movement.movement.previousDelta=step.previousDelta;
     this.step(step.currentDelta);
     substeps++;
    }
    frame.time.currentDelta=schedule.currentDelta;
    frame.time.previousDelta=schedule.previousDelta;
   },
   afterMove:()=>frame.afterMove(),
  });
  return {...result,substeps};
 }
 // Pure scene projection of owned registered rows. The RAF consumer cannot
 // create/advance workers and shares no route/simulation timer with this API.
 carScenes(){
  const groups=new Map();
  for(const id of this.visualRows.keys()){
   if(!this.actors.has(id))continue;
   const entryIndex=this.visualEntries.get(id);
   if(!index(entryIndex)||entryIndex>=this.entryKeys.length)throw Error('Registered car visual entry is required');
   let ids=groups.get(entryIndex);
   if(!ids){ids=[];groups.set(entryIndex,ids);}
   ids.push(id);
  }
  const commonCount=this.handler.records.size?Math.max(...this.handler.records.keys())+1:0;
  return [...groups].map(([entryIndex,visibleIds])=>({
   owner:this,entryIndex,appearanceKey:this.entryKeys[entryIndex],visibleIds,commonCount,
   getCommon:id=>this.handler.records.get(id),getVisual:id=>this.visualRows.get(id),
   getActor:id=>this.actors.get(id),core:this.sceneCore,
  }));
 }
 carScene(){
  return this.carScenes().find(scene=>scene.appearanceKey==='40e0c600:66b91bdf')??null;
 }
}
