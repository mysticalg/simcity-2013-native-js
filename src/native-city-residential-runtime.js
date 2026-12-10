import {NativeResidentialWorld} from './native-residential-world.js';
import {NativeCityResidentialHomes} from './native-city-residential-homes.js';
import {nativeResidentialConstructionContext} from './native-residential-construction.js';
import {countResidentialConstructionRule} from './residential-construction-actions.js';
import {countUnitRule,runUnitRuleChain} from './unit-rules.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {nativeCoreCanDeliver,nativeCoreDeliver} from './core-transaction-delivery.js';
import {nativeForwardCoreTransaction} from './core-transaction-forward.js';
import {nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {nativeTransportDeliveryProperties,nativeTransportInventoryDeliveryByte} from './transport-delivery-properties.js';
import {nativeStaticUnitSoundAliases} from './unit-sound-events.js';
import {nativeRoadJournalHeader} from './road-world.js';
import {nativeTransportEntrySelector} from './transport-entry-selection.js';
import {nativeConstructCommonAgent} from './car-common-initialization.js';
import {commonAgentInitialPosition,commonAgentInitialDirection} from './worker-runtime.js';
import {nativePreflightResidentialRetirement} from './native-residential-retirement.js';
import {NativeCoreTransportEntries} from './core-transport-entries.js';
import {nativeRunResidentialWorkers} from './native-residential-workers.js';
import {nativeRunResidentialIntake} from './native-residential-intake.js';
import {NativeHiddenUnitDelivery} from './native-hidden-unit-delivery.js';
const hex=n=>n.toString(16).padStart(8,'0'),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const clone=value=>JSON.parse(JSON.stringify(value));
const constructionAction=rule=>[0x00800001,0x01000000,0x03000000].includes(rule.raw[1]);

// Concrete shared Unit/core/Signal adapter, without an invented destination,
// local inventory or transport clock. All ordinals use the existing registry.
export class NativeCityResidentialRuntime{
 constructor({city,creation,construction,soundAliases,transportDeliveryProperties,transportEntryAliases,coreTransportEntries=null,homeCompletion=null,retirement=null,workerPrograms=null,hiddenPhase=null,core,pool,registry,sharedSinks,lotSinks,transport,randomState,snapshot=null}){
  const source=transport?.sourceOwners;
  if(!source?.owners||!transport.carWorld||sharedSinks?.core!==core||lotSinks?.sharedSinks!==sharedSinks||!word(randomState?.word)||soundAliases?.format!==1||transportDeliveryProperties?.format!==1)throw Error('Actual registered residential transport, metadata and common core required');
  Object.assign(this,{city,creation,construction,soundAliases,transportDeliveryProperties,homeCompletion,retirement,workerPrograms,core,pool,registry,sharedSinks,lotSinks,transport,source});
  this.outputs=snapshot?.outputs?clone(snapshot.outputs):[];
  if(!Array.isArray(this.outputs)||this.outputs.length>100000)throw Error('Saved original residential event outputs required');
  this.rules={...sharedSinks.hidden.definitions.rules,...creation.rules,...homeCompletion?.rules,...construction.rules,...retirement?.rules,...workerPrograms?.rules};
  this.ruleForIndex=index=>{const identity=registry.mapping.rules[index],rule=this.rules[hex(identity??0)];if(!rule)throw Error('Original registered residential rule coverage unavailable: '+index);return rule;};
  if(snapshot?.coreEntries&&!coreTransportEntries)throw Error('Saved generic core entries require their original catalogue');
  this.entries=coreTransportEntries?new NativeCoreTransportEntries(coreTransportEntries,transport.carWorld.entryKeys,snapshot?.coreEntries??null):null;
  if(this.entries){
   transport.carWorld.coreEntries=this.entries;
   transport.entryIndex=identity=>this.entries.entryIndex(identity);
   transport.selectEntry=nativeTransportEntrySelector(transportEntryAliases,this.entries.entryKeys);
  }else if(transport.selectEntry===undefined)transport.selectEntry=nativeTransportEntrySelector(transportEntryAliases,transport.carWorld.entryKeys);
  source.owners.ruleForIndex=this.ruleForIndex;
  const signalHandler=core.handlers.length;source.handlerIndices.set(0x34f64dcd,signalHandler);
  for(const key of ['forwardObservers','deliveryObservers','ruleObservers'])if(core[key]===undefined)core[key]=[];
  if(core.allowUnknownHandlerByte===undefined)core.allowUnknownHandlerByte=0;
  const current=slot=>sharedSinks.current(slot),unitPosition=slot=>current(slot).unit.frame.position;
  this.hiddenDelivery=hiddenPhase===null?null:new NativeHiddenUnitDelivery({city,core,pool,registry,sharedSinks,phase:hiddenPhase,transport});
  this.providers={...sharedSinks.providers,
   transportDefinition:entry=>{if(this.entries)return this.entries.definition(entry);const key=transport.carWorld.entryKeys[entry];if(!key)throw Error('Actual registered transport entry required');return{transferInventoryByte:nativeTransportInventoryDeliveryByte(nativeTransportDeliveryProperties(transportDeliveryProperties,key,'simulation'),()=>nativeTransportDeliveryProperties(transportDeliveryProperties,key,'visual'))};},
   createRuleInstance:(unit,ruleIndex)=>{const slot=core.units.indexOf(unit),view=current(slot);if(view.external){unit.ruleInstances.push(ruleIndex);return unit.ruleInstances.length-1;}return sharedSinks.hidden.appendRuleInstance(view.record.root.runtime.reference,hex(registry.mapping.rules[ruleIndex]));},
   ruleDefinition:this.ruleForIndex,
   ruleEligible:(unit,ruleIndex,rule)=>{
    const slot=core.units.indexOf(unit),view=current(slot);if(!view.external){if(!this.hiddenDelivery)throw Error('Original hidden Unit delivery phase is not bound');return this.hiddenDelivery.eligible(slot,rule);}
    const context=this.context(view.external.owner.lotId);if(!nativeUnitRuleControlEligible(rule,{localFlags:context.localFlags,globalFlags:city.nativeGlobals.controlWords}))return false;
    const result=constructionAction(rule)&&construction.rules[rule.id]?countResidentialConstructionRule(rule,context,this.world.services(view.external.owner.lotId)):countUnitRule(rule,context);return result.eligible??result.count>0;
   },
   executeUnitRule:(slot,instance)=>{
    const view=current(slot);if(!view.external){if(!this.hiddenDelivery)throw Error('Original hidden Unit delivery phase is not bound');return this.hiddenDelivery.execute(slot,instance);}const index=view.unit.ruleInstances[instance],rule=this.ruleForIndex(index),lotId=view.external.owner.lotId;
    if(construction.rules[rule.id])return this.world.runRule(lotId,rule.id);
    if(homeCompletion?.assets[view.record.asset]?.bindings.some(row=>row.rule===rule.id)){const result=nativeRunResidentialIntake(city,lotId,creation,construction,homeCompletion,rule.id,this.world.services(lotId));this.changed(lotId,result);return result;}
    const result=runUnitRuleChain(this.rules,rule.id,this.context(lotId));this.changed(lotId,result);return result;
   },
   transactionBins:tx=>[...tx.bins.bins].map(([identity,row])=>({index:registry.resourceIndex(identity),amount:row.amount})),
   unitResourceBin:(unit,index)=>unit.binEntries.find(row=>row.resourceIndex===index)??null,
   requestCompletion:id=>nativeQueueCoreTransactionCompletion(core,id),refreshUnitSinks:slot=>{const view=current(slot);return view.external?lotSinks.refresh(view.external.owner.lotId,false):sharedSinks.refresh(view.record,slot,false);},
  };
  const command=(opcode,a,b)=>{if(core.word1904<core.word17a0){nativeRoadJournalHeader(core.stream,0,(core.word17a0-core.word1904)>>>0,0);core.word1904=core.word17a0;}nativeRoadJournalHeader(core.stream,opcode,a,b);};
  this.command=command;
  const output=(lotId,event,meta)=>{if(this.outputs.length>=100000)throw Error('Original residential event output queue bound reached');this.outputs.push({lotId,event:{...event},meta:{...meta}});};
  this.world=new NativeResidentialWorld({city,creation,construction,core,pool,sharedRandom:randomState,commonRecords:new Map(),owners:{
   resolveHandler:identity=>source.owners.resolveHandler(identity),ruleIndex:id=>registry.ruleIndex(parseInt(id,16)),ruleForIndex:this.ruleForIndex,
   sinkIndex:identity=>registry.sinkIndex(identity),sink:index=>{const row=core.targetRecords[index];if(!row)throw Error('Actual registered Signal target required');return row;},
   entryIndex:identity=>transport.entryIndex(identity),speedDefinition:entry=>this.entries?this.entries.definition(entry):transport.carWorld.entryDefinitions[entry],
   transactionDefinitions:identity=>this.entries?this.entries.transactionDefinitions(identity):construction,
   unitForReference:ref=>core.unitState574[ref.slot]===ref.stamp?core.units[ref.slot]??null:null,unitPosition,
   registerUnit:(lotId,ref,world)=>lotSinks.register(lotId,ref,world),
   resetRejectedUnit:(ref,record)=>{if(sharedSinks.views.has(ref.slot)||core.units[ref.slot]!==undefined||record.root.runtime!==undefined)throw Error('Rejected unpublished residential Unit acquired an external owner');},
   runPeriodicRoot:(lotId,root)=>this.runWorkers(lotId,root),
   contextServices:lotId=>{const record=city.nativeUnits.lots.get(lotId);return{unitSoundAliases:nativeStaticUnitSoundAliases(soundAliases,record.asset),emitEvent:(event,meta)=>output(lotId,event,meta),dispatchSoundEvent:(event,meta)=>output(lotId,event,meta),dispatchAlertEvent:(event,meta)=>output(lotId,event,meta),dispatchLifecycleEvent:(event,meta)=>output(lotId,event,meta)};},
   coreDeliveryProviders:()=>this.providers,dispatchDeferred:()=>transport.dispatch(),
   dispatchUnitEvents:()=>{if(city.nativeUnits.events.length)throw Error('Original deferred residential state-event programs are not covered');},
   failTransaction:id=>nativeQueueCoreTransactionCompletion(core,id),unitChanged:(lotId,result)=>this.changed(lotId,result),
  }});
  lotSinks.bindWorld(this.world);
  if(snapshot!==null)this.restoreSignal(snapshot.signal);
  //The selected worker clock cannot become active until its genuine walker
  //handler owns admission, motion and completion in this SAME transport.
  //Source data alone does not enable a presentation-only pedestrian actor.
  const activeWorkers=transport.pedestrianWorld?.handler?.identity30===0xe7565405?workerPrograms:null;
  this.homes=new NativeCityResidentialHomes({city,creation,construction,workerPrograms:activeWorkers,core,world:this.world,sinks:lotSinks,snapshot:snapshot?.homes??null});
  source.owners.deliverTransaction=(id,target,rule)=>nativeForwardCoreTransaction(core,id,target,rule,{
   ruleForIndex:this.ruleForIndex,resolveHandler:source.owners.resolveHandler,
   unitReference:slot=>slot<0?{slot:-1,stamp:0xffffffff}:city.nativeUnits.pool.reference(slot),unitPosition,
   completeTransaction:id=>nativeQueueCoreTransactionCompletion(core,id),ruleJournalWord:identity=>identity,
   selectEntry:(identity,seed)=>{if(typeof transport.selectEntry!=='function')throw Error('Original seeded transport entry registry is not bound');return transport.selectEntry(identity,{word:seed});},
   handlerForIdentity:identity=>{if(this.entries){const index=this.entries.entryIndex(identity);if(index<0)throw Error('Original core transport default handler metadata unavailable');return this.entries.definition(index).handler;}const entry=sharedSinks.hidden.definitions.transports[hex(identity)];if(!entry)throw Error('Original transport default handler metadata unavailable');return entry.handler;},
   entryPrototype:index=>{if(!this.entries)throw Error('Original global entry prototype owner is not bound');return this.entries.inventoryRecord(index,registry);},
  });
  source.owners.canDeliver=(...args)=>nativeCoreCanDeliver(core,...args,this.providers);
  source.owners.deliver=(...args)=>nativeCoreDeliver(core,...args,this.providers);
  if(transport.carWorld.preparation)Object.assign(transport.carWorld.preparation,{ruleForIndex:this.ruleForIndex,canDeliver:source.owners.canDeliver,deliver:source.owners.deliver,coreDelivery:this.providers});
  transport.emitUnitEvent=command;
 }
 context(lotId){const result=nativeResidentialConstructionContext(this.city,lotId,this.creation,this.construction,this.world.services(lotId)).context,unit=this.lotSinks.unitForReference(this.city.nativeUnits.lots.get(lotId).root.runtime.reference),transaction=unit.boundTransaction<0?null:this.pool.transactions.get(unit.boundTransaction);result.boundTransaction=transaction;if(transaction)result.agent=transaction.bins;return result;}
 runWorkers(lotId,root){
  if(!this.workerPrograms||this.transport.pedestrianWorld?.handler?.identity30!==0xe7565405)throw Error('Original production walker handler is not bound');
  const services={...this.world.services(lotId),workerDeparture:(rule,binding)=>{
   const reference=binding.root.runtime.reference,entryIndex=this.transport.entryIndex(rule.transportId),sourceRuleIndex=this.registry.ruleIndex(parseInt(rule.id,16));
   if(entryIndex<0||sourceRuleIndex<0||typeof this.transport.carWorld.syncPool!=='function')throw Error('Actual registered residential worker prototype, source rule and pool owner required');
   const definitions=this.entries?this.entries.transactionDefinitions(rule.transportId):this.sharedSinks.hidden.definitions;
   return{definitions,canReach:(actual,context)=>this.transport.canReach(actual,context,binding.record),sourceUnit:reference.slot,sourceStamp:reference.stamp,sourceRuleIndex,pool:this.pool,creation:{entryIndex,tick:this.core.word17a0,position:this.lotSinks.unitForReference(reference).frame.position},afterDeparture:()=>this.transport.carWorld.syncPool()};
  }};
  const result=nativeRunResidentialWorkers(this.city,lotId,this.creation,this.construction,this.workerPrograms,root,services);this.changed(lotId,result);return result;
 }
 preflight(lotIds){
  if(!Array.isArray(lotIds)||lotIds.length>5000||lotIds.some(id=>!Number.isInteger(id)||id<0)||new Set(lotIds).size!==lotIds.length)throw Error('Actual unique lot removal identities required');
  for(const lotId of lotIds){const record=this.city.nativeUnits.lots.get(lotId);if(!record?.nodes.some(node=>node.runtime!==undefined))continue;
   try{if(!this.retirement)throw Error('Original residential removal catalogue is not bound');nativePreflightResidentialRetirement(this.city,lotId,this.creation,this.construction,this.retirement,this.world.services(lotId));}
   catch(error){return{ok:false,reason:'native-retirement-coverage',lotId,message:'Demolition is not ready for this building yet. It has been kept in place.',detail:error.message};}
   //Only full source cleanup can authorize destroying a native owner.
   return{ok:false,reason:'native-retirement-cleanup',lotId,message:'Demolition is not ready for this building yet. It has been kept in place.',detail:'Original Unit observers and lifetime cleanup are not fully bound'};
  }
  return{ok:true};
 }
 changed(lotId,result){const record=this.city.nativeUnits.lots.get(lotId),unit=this.lotSinks.unitForReference(record.root.runtime.reference);for(const row of result?.trace??[])if(row.changes?.some(change=>change.scope==='local'&&change.before!==change.after))unit.binChanges=(unit.binChanges+1)>>>0;this.lotSinks.refresh(lotId,false);}
 restoreSignal(saved){
  if(saved?.format!==1||!Array.isArray(saved.records)||saved.records.length>100000||!Array.isArray(saved.initialized)||saved.initialized.length>100000||!word(saved.delivered)||!word(saved.advanced))throw Error('Saved original Signal transport state required');
  const active=new Set(saved.initialized),slots=this.pool.generations.snapshot().values.length,fresh=nativeConstructCommonAgent({position:commonAgentInitialPosition,direction:commonAgentInitialDirection});
  for(const row of saved.records){
   if(!Array.isArray(row)||row.length!==2)throw Error('Saved Signal record shape differs');const[id,record]=row;
   if(!Number.isInteger(id)||id<0||id>=slots||this.world.signal.records.has(id)||!record||typeof record!=='object')throw Error('Saved Signal record slot differs');
   if(active.has(id)){if(this.pool.transactions.get(id)?.handler!==0x34f64dcd)throw Error('Saved active Signal transaction handler differs');}
   else if(Object.keys(fresh).some(key=>JSON.stringify(record[key])!==JSON.stringify(fresh[key])))throw Error('Inactive Signal common record was not reset');
   this.world.signal.records.set(id,clone(record));
  }
  for(const id of saved.initialized)if(!this.world.signal.records.has(id))throw Error('Saved Signal active reference differs');this.world.signal.initialized.push(...saved.initialized);this.world.signal.delivered=saved.delivered;this.world.signal.advanced=saved.advanced;
 }
 snapshot(){const s=this.world.signal;return{format:1,homes:this.homes.snapshot(),signal:{format:1,records:clone([...s.records]),initialized:[...s.initialized],delivered:s.delivered,advanced:s.advanced},outputs:clone(this.outputs),...(this.entries?{coreEntries:this.entries.snapshot()}: {})};}
}
