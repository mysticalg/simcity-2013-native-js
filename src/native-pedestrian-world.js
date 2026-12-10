import {nativeConstructCommonAgent,nativeInitializeCarCommonAgent,nativeResetCommonAgent} from './car-common-initialization.js';
import {nativeStartTransportHandler} from './transport-handler-start.js';
import {nativeTransportHandlerFrame} from './transport-handler-frame.js';
import {nativePedestrianWorldFrame} from './pedestrian-world-frame.js';
import {nativeStepPrivatePedestrianMode3} from './pedestrian-private-step.js';
import {nativePrepareOrdinaryPrivatePedestrianSteering,nativePedestrianPrivateSteeringTuning} from './pedestrian-private-steering.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativePrepareStartingPedestrian} from './pedestrian-actor-state.js';
import {nativeAdmitQueuedPedestrian} from './pedestrian-admission.js';
import {nativeAttachPedestrianToSource} from './pedestrian-source-attachment.js';
import {nativeCommitPrivatePedestrianPoses} from './pedestrian-private-pose-frame.js';
import {nativePedestrianVisitSceneFrames} from './pedestrian-scene-frame.js';
import {nativeSelectPedestrianAppearance} from './pedestrian-appearance-selection.js';
import {nativeVehicleSceneMatrix} from './vehicle-scene-matrix.js';
import {commonAgentInitialPosition,commonAgentInitialDirection} from './worker-runtime.js';
import {nativeRemoveTransportHandler} from './transport-handler-completion.js';
import {nativeRemovePrivatePedestrianQueue} from './pedestrian-queue-removal.js';
import {nativeDestroyPedestrianActor,nativeRemovePublicPedestrianQueue} from './pedestrian-completion.js';
import {nativeSelectPedestrianSchedulingMode,nativeUpdatePedestrianQueueBudget} from './pedestrian-frame-scheduling.js';

const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const index=value=>Number.isInteger(value)&&value>=0&&value<=0x7fffffff;
const commonDefaults={position:commonAgentInitialPosition,direction:commonAgentInitialDirection};

function requireOwners(owners,names,label){
 const missing=names.filter(name=>typeof owners?.[name]!=='function');
 if(missing.length)throw Error('Original '+label+' owners required: '+missing.join(', '));
}

// One fresh walker handler shares the actual core transaction pool and source
// graph registry. This owner joins the recovered startup/admission/attachment
// consumers. The complete 74eea0 motion dispatcher remains an explicit owner.
export class NativePedestrianWorld{
 constructor({core,pool,rules,entryDefinitions,shapes,sinkIds,random,roadRandom,
  unitPathState,roadStyles,publicProfiles,targets,owners,scene}){
  if(!core||core.transactions!==pool?.transactions||core.deferred!==pool?.queue||
     !(pool.transactions instanceof Map)||!Array.isArray(core.transactionGenerations)||
     !rules||!Array.isArray(entryDefinitions)||!Array.isArray(shapes)||
     entryDefinitions.length!==shapes.length||!Array.isArray(sinkIds)||
     !sinkIds.every(word)||new Set(sinkIds).size!==sinkIds.length||
     !word(random?.word)||!word(roadRandom?.word)||
     !(unitPathState?.sourceStates instanceof Map)||!Array.isArray(roadStyles)||
     !Array.isArray(publicProfiles)||!Array.isArray(targets))throw Error('Original shared pedestrian core, registry and source ownership required');
  requireOwners(owners,['requestRemoval','fallbackAdmission','transactionUnitIndex'], 'pedestrian handler');
  this.core=core;
  this.pool=pool;
  this.rules=rules;
  this.entryDefinitions=entryDefinitions;
  this.shapes=shapes;
  this.sinkIndices=new Map(sinkIds.map((identity,index)=>[identity,index]));
  this.random=random;
  this.roadRandom=roadRandom;
  this.privateSteering={lateralRandom:random,tuning:nativePedestrianPrivateSteeringTuning};
  this.unitPathState=unitPathState;
  this.roadStyles=roadStyles;
  this.publicProfiles=publicProfiles;
  this.targets=targets;
  this.owners=owners;
  this.scene=scene;
  this.actors=new Map();
  this.handler={identity30:0xe7565405,records:new Map(),initialized:[],active:[]};
  this.entries=entryDefinitions.map(()=>({count:0,ids:[]}));
  this.handler.entries=this.entries;
  this.activeCount=0;
  this.providers={...owners,
   getActor:id=>this.actors.get(id)??null,
   getCommon:id=>this.handler.records.get(id),
   commonCount:()=>this.commonCount(),
   transactionReference:id=>this.reference(id),
   resolveTransactionReference:reference=>this.resolve(reference),
   shapeForEntry:entry=>this.shapes[entry],
   attachToSource:(id,unit,target,mode,setTarget,commitPose)=>this.attach(id,unit,target,mode,setTarget,commitPose),
  };
 }

 commonCount(){
  return this.core.transactionGenerations.length;
 }

 reference(id){
  const transaction=this.pool.transactions.get(id);
  return transaction?{slot:id,stamp:transaction.stamp}:null;
 }

 resolve(reference){
  return reference&&this.pool.transactions.get(reference.slot)?.stamp===reference.stamp?reference.slot:-1;
 }

 start(id,transaction){
  if(!index(id)||this.pool.transactions.get(id)!==transaction||transaction.handler!==0xe7565405)
   throw Error('Actual shared-core pedestrian transaction required');
  if(!this.handler.records.has(id))this.handler.records.set(id,nativeConstructCommonAgent(commonDefaults));
  // 89ec70's false age predicate is shared by Vehicle and Pedestrian.
  return nativeStartTransportHandler(this.handler,id,transaction,{
   initializeCommon:(slot,actual)=>nativeInitializeCarCommonAgent(this.handler,slot,actual,{
    rule:this.rules[actual.rule],definitionForEntry:entry=>this.entryDefinitions[entry],
    sinkIndex:identity=>this.sinkIndices.get(identity)??-1,
    transactionReference:value=>this.reference(value),
    resolveTransactionReference:reference=>this.resolve(reference),randomState:this.random,
   }),
   resetCommon:slot=>nativeResetCommonAgent(this.handler,slot,commonDefaults),
   requestRemoval:slot=>this.owners.requestRemoval(slot),
   prepare:slot=>nativePrepareStartingPedestrian(this,this.handler.records.get(slot),slot,this.providers),
  });
 }

 attach(id,unit,target,mode,setTarget,commitPose){
  return nativeAttachPedestrianToSource(this,this.handler.records.get(id),id,unit,target,mode,setTarget,commitPose,this.providers);
 }

 admit(id,unit){
  const common=this.handler.records.get(id);
  if(!common)throw Error('Original started pedestrian common record required');
  return nativeAdmitQueuedPedestrian(this,common,id,unit,this.providers);
 }

 //The actual walker D26DB4+2C resolves83BE10 directly. Its +8C actor
 //destructor73E9E0 has no Vehicle route-release wrapper or reservation body.
 completeHandler(id){
  const p={...this.providers,commonDefaults,
   removePrivateQueue:(id,queue)=>nativeRemovePrivatePedestrianQueue(this.unitPathState,id,queue,this.providers),
   removePublicQueue:(id,queue)=>nativeRemovePublicPedestrianQueue(this,id,queue,this.providers),
   removeActor:id=>nativeDestroyPedestrianActor(this,id),
  };
  return nativeRemoveTransportHandler(this.handler,id,p);
 }

 // 83e5a0 drains genuinely pending starts before route refresh and movement.
 // The caller supplies the real walker-specific 74eea0 movement owner.
 update(delta,frame){
  requireOwners(frame,['privateSourcesDirty','refreshPrivateSources','routeRegistryRevision',
   'refreshRouteContexts','refreshMasks','processContextChanges','afterMove'], 'pedestrian frame');
  if(!this.movement)requireOwners(frame,['move'],'pedestrian movement');
  if(!word(frame.state?.registryRevision)||typeof frame.state.maskRefreshPending!=='boolean')
   throw Error('Original pedestrian frame revision and mask state required');
  frame.state.active=this.handler.active;
  return nativeTransportHandlerFrame(frame.state,delta,{
   privateSourcesDirty:()=>frame.privateSourcesDirty(),
   refreshPrivateSources:()=>frame.refreshPrivateSources(),
   transactionUnitIndex:(id,offset)=>this.owners.transactionUnitIndex(id,offset),
   admit:(id,unit)=>this.admit(id,unit),
   routeRegistryRevision:()=>frame.routeRegistryRevision(),
   refreshRouteContexts:()=>frame.refreshRouteContexts(),
   refreshMasks:()=>frame.refreshMasks(),
   processContextChanges:()=>frame.processContextChanges(),
   move:elapsed=>this.movement?this.step(elapsed):frame.move(this,elapsed),
   afterMove:()=>frame.afterMove(),
  });
 }

 commitPrivatePoses(){
  return nativeCommitPrivatePedestrianPoses(this,this.providers);
 }

 // 73f840's canonical current private queue lookup uses actor+88/+6c.
 // The movement phase sets queueIndex6c before stepping. No record is added
 // and an absent/stale entry cannot become an authored preview path.
 privateMotionRawRecord(actor){
  requireOwners(this.providers,['unitReferenceIndex'],'pedestrian private source');
  const sourceIndex=this.providers.unitReferenceIndex(actor.sourceReference);
  const source=this.unitPathState.sourceStates.get(sourceIndex),encoded=actor.encodedPath88;
  if(!source||!Number.isInteger(encoded)||encoded<0||!Number.isInteger(actor.queueIndex6c)||actor.queueIndex6c<0)return null;
  const raw=source.pathRows[encoded>>1]?.queues?.[encoded&1]?.[actor.queueIndex6c];
  return raw??null;
 }

 privateMotionRecord(actor){
  const raw=this.privateMotionRawRecord(actor);
  return raw?nativeCarQueueRecordView(raw):null;
 }

 // The actual private-world phase calls this after its path/steering owners
 // have supplied the real motion mode and registered dimensions/boundary.
 stepPrivateRecord(id,delta,motion){
  const actor=this.actors.get(id),common=this.handler.records.get(id);
  if(!actor||!common)throw Error('Original started private pedestrian required');
  let prepareSteering=motion?.prepareSteering;
  if(prepareSteering===undefined&&this.privateSteering){
   prepareSteering=(actualCommon,actualActor,record,elapsed,mode)=>
    nativePrepareOrdinaryPrivatePedestrianSteering(actualCommon,actualActor,record,elapsed,mode,{
     roadRandom:this.roadRandom,lateralRandom:this.privateSteering.lateralRandom,
     tuning:this.privateSteering.tuning,currentRecord:current=>this.privateMotionRecord(current),
    });
  }
  return nativeStepPrivatePedestrianMode3(common,actor,delta,{
   ...motion,prepareSteering,currentRecord:actual=>this.privateMotionRecord(actual),
  });
 }

 bindPrivateSteering({lateralRandom=this.random,tuning=nativePedestrianPrivateSteeringTuning}={}){
  this.privateSteering={lateralRandom,tuning};
  return this;
 }

 bindMovement(state,providers){
  this.movement={state,providers:{
   phase736a90:budget=>nativeSelectPedestrianSchedulingMode(state,budget),
   phase739c80:budget=>nativeUpdatePedestrianQueueBudget(state,budget),
   ...providers,commitPrivatePoses:()=>this.commitPrivatePoses()}};
  return this;
 }

 step(delta){
  if(!this.movement)throw Error('Original pedestrian movement frame owners are not bound');
  return nativePedestrianWorldFrame(this.movement.state,delta,this.movement.providers);
 }

 // Graphics start observation owns visual rows and their stable random bits.
 // Admission owns entries[].ids. Reading the scene cannot admit an actor,
 // advance motion, consume a random draw or increment an animation clock.
 pedestrianScene(){
  if(!this.entries.some(entry=>entry.ids.length))return null;
  const scene=this.scene;
  if(!scene||!Array.isArray(scene.entries)||scene.entries.length!==this.entries.length||
     !(scene.visualRows instanceof Map)||typeof scene.clock!=='function'||
     typeof scene.afterSubmit!=='function')throw Error('Original pedestrian appearance and graphics owners required');
  const animationClock=scene.clock();
  if(!Number.isFinite(animationClock)||animationClock<0)throw Error('Original pedestrian visual clock required');
  const outputs=[];
  for(const [entryIndex,entry]of this.entries.entries()){
   if(!entry.ids.length)continue;
   const appearance=scene.entries[entryIndex];
   if(!appearance?.options)throw Error('Original registered pedestrian appearance required');
   nativePedestrianVisitSceneFrames({visibleIds:entry.ids,commonCount:this.commonCount(),
    appearanceIndex:entryIndex,appearanceFrame:appearance.frame,runtime:scene.runtime,
    getActor:id=>this.actors.get(id),getCommon:id=>{
     const common=this.handler.records.get(id);
     return common&&{activeIndex:common.sinkIndex,appearanceIndex:common.entryIndex,
      position:common.position,direction:common.direction};
    },
    submit:(id,frame)=>{
     const visual=scene.visualRows.get(id),actor=this.actors.get(id);
     if(!word(visual?.field0))throw Error('Original transaction-observed pedestrian visual row required');
     const selected=nativeSelectPedestrianAppearance(appearance.options,{
      randomBits:visual.field0,velocity:[actor.velocity78,actor.velocity7c,0],scale:frame.scale,
     });
     const outputFrame={...frame,scale:selected.scale};
     outputs.push({id,matrix:nativeVehicleSceneMatrix(outputFrame),modelFlag:selected.modelFlag,simInfo:selected.simInfo});
    },afterSubmit:(frame,source)=>scene.afterSubmit(frame,source),
   });
  }
  return {outputs,animationClock};
 }
}
