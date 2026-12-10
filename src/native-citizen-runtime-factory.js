import {ResourceBins} from './bin-rules.js';
import {NativeGenerationPool} from './zoning-pools.js';
import {createWorkerTransactionQueue} from './worker-departures.js';
import {nativeCorePeriodsFromClock,nativeSetCorePeriods,nativeAdvanceCorePeriods,nativeCorePeriodFloorFloat} from './native-core-periods.js';
import {NativeUnitSinkRegistry} from './native-unit-sink-registry.js';
import {NativeHiddenSinks} from './native-hidden-sinks.js';
import {NativeHiddenUnitPhase} from './native-hidden-unit-phase.js';
import {NativeUnitPeriodicWorld} from './native-unit-periodic-world.js';
import {NativeImmigrationWorld} from './native-immigration-world.js';
import {NativeCityTraffic} from './native-city-traffic.js';
import {nativeRunRegionalMarkerBirth} from './native-citizen-runtime.js';
import {specializeRuleSchedule} from './rule-schedule.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {NativeCityLotSinks} from './native-city-lot-sinks.js';
import {nativeCityLotFrameProvider} from './native-city-lot-frame.js';
import {NativeCityResidentialRuntime} from './native-city-residential-runtime.js';

const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const clone=value=>JSON.parse(JSON.stringify(value));
const ordered=values=>[...new Set(values)].sort((a,b)=>a-b);
const hash=/^[0-9a-f]{64}$/;
const supportedRoots=new Set(['2d34dc02','2d34dc01','2d34dc00','3b2ca349','3b2ca34a','3b2ca34b','612f1dd0','612f1dd3','612f1dd2','72508af3','72508af0','72508af1']);

function identityMapping(bindings,definitions,globals,unitResources,assets){
 const resources=[...bindings.referencedIds.resources,...globals.resources];
 resources.push(...(assets.coreTransportEntries?.referencedIds?.resources??[]));
 resources.push(...(assets.workerPrograms?.referencedIds?.resources??[]));
 const ruleIds=[...bindings.referencedIds.rules,...Object.keys(definitions.rules).map(id=>parseInt(id,16))];
 for(const asset of Object.values(definitions.resourceDefinitions.assets))for(const layer of asset.layers)for(const row of layer.declarations)resources.push(row.resource);
 for(const asset of Object.values(unitResources.assets))for(const layer of asset.layers){
  for(const row of layer.declarations)resources.push(row.resource);
  for(const registrations of Object.values(layer.ruleRegistrations))for(const key of registrations)ruleIds.push(key[0]);
 }
 for(const transport of Object.values(definitions.transports))for(const row of transport.bins)resources.push(row.resource);
 for(const source of [assets.residentialCreation,assets.residentialConstruction,assets.homeCompletion,assets.residentialRetirement,assets.workerPrograms])for(const id of Object.keys(source?.rules??{}))ruleIds.push(parseInt(id,16));
 return{referenceIds:ordered(resources),ruleIds:ordered(ruleIds)};
}
function restorePool(saved){
 if(saved===null)return createWorkerTransactionQueue();
 if(!saved||!Array.isArray(saved.transactions)||!Array.isArray(saved.queue)||saved.transactions.length>100000)throw Error('Canonical original transaction pool snapshot required');
 const pool={generations:new NativeGenerationPool(saved.generations),transactions:new Map(),queue:clone(saved.queue)};
 for(const row of saved.transactions){
  if(!row||!Number.isInteger(row.id)||row.id<0||!word(row.stamp)||pool.transactions.has(row.id)||!Array.isArray(row.bins)||
     pool.generations.handleAt(row.id)!==row.stamp.toString(16).padStart(8,'0')+row.id.toString(16).padStart(8,'0'))throw Error('Saved original transaction identity differs');
  const bins=new ResourceBins([],{allowOverCapacity:true}),seen=new Set();
  for(const bin of row.bins){if(!Array.isArray(bin)||bin.length!==3||!word(bin[0])||seen.has(bin[0]))throw Error('Saved original transaction resource differs');seen.add(bin[0]);bins.set(...bin);}
  pool.transactions.set(row.id,{...clone(row),bins});
 }
 return pool;
}
function poolSnapshot(pool){return{generations:pool.generations.snapshot(),queue:clone(pool.queue),transactions:[...pool.transactions.values()].map(tx=>({...clone({...tx,bins:undefined}),bins:[...tx.bins.bins].map(([id,row])=>[id,row.amount,row.capacity])}))};}

//Production owner for the selected original regional Units. City.tick calls
//one actual native integer tick; this does not invent other GlassBox phases.
//Original templates/clocks create the source Units, original resources and
//reachability create departures, and the registered transport world owns
//startup/admission/movement over the same transaction pool and core.
export class NativeCitizenRuntime{
 constructor({city,state=city,assets,snapshot=null,hostSeeds={trigger:1,scene:1,road:1},createTransport}){
  const hidden=state?.nativeHidden,globals=state?.nativeGlobals,units=state?.nativeUnits;
  if(!city||!hidden||hidden.pool!==units?.pool||!globals?.bins||!Array.isArray(globals.controlWords)||
     assets?.clock?.format!==1||!Number.isFinite(assets.clock.tickRate)||assets.clock.tickRate<=0||
     assets.maps?.format!==1||!assets.unitSinkBindings||typeof createTransport!=='function')throw Error('Actual City native owners, source catalogues and transport factory required');
  const definitions=hidden.definitions,origin={site:hidden.site.key,sha256:hidden.site.source.decompressedSha256};
  if(!hash.test(origin.sha256)||snapshot!==null&&(snapshot?.format!==1||snapshot.origin?.site!==origin.site||snapshot.origin?.sha256!==origin.sha256))throw Error('Saved native citizen runtime origin differs');
  const seeds=snapshot?.randomStates??Object.fromEntries(['trigger','scene','road'].map(key=>[key,{word:hostSeeds[key]}]));
  if(['trigger','scene','road'].some(key=>!word(seeds[key]?.word)))throw Error('Separate persisted native trigger, scene and road random states required');
  if(seeds.trigger.word!==seeds.road.word)throw Error('Original trigger and road random source share00E7AD80 and cannot have different saved words');
  this.randomStates={scene:{word:seeds.scene.word},road:{word:seeds.road.word}};
  this.randomStates.trigger=this.randomStates.road;
  this.origin=origin;this.city=city;this.state=state;this.assets=assets;this.unsupportedRules=new Set();
  this.pool=restorePool(snapshot?.pool??null);
  const mapping=identityMapping(assets.unitSinkBindings,definitions,globals,units.resources,assets);
  this.registry=new NativeUnitSinkRegistry(assets.unitSinkBindings,{...mapping,saved:snapshot?.registry??null,preserveSavedOrdinals:true});
  this.journal=[];this.pendingCommands=[];
  //005E3BE0 constructor branches. Tick/UID bootstrap values are owned by
  //the original loaded site. NativeHiddenUnits owns the source UID counter.
  const core=this.core={word17a0:hidden.site.ticks,word1904:0,word1908:-1,busy:0,suppressDeferredByte:0,
   remainder:0,transportFrameActive:false,unitEventRefreshPending:false,
   unitState574:units.pool.stamps574,unitState584:units.pool.stamps584,
   transactions:this.pool.transactions,deferred:this.pool.queue,transactionPool:this.pool.generations,
   transactionGenerations:[...this.pool.generations.snapshot().values],
   observers:[],handlers:[],completionObservers:[],completionHandlers:[],
   units:[],targetPool:{size:0,free:[]},targetRecords:[],sinkObservers:[],sinkHandlers:[],
   periods:nativeCorePeriodsFromClock(assets.clock),
   stream:{write:bytes=>{this.journal.push([...bytes]);return true;}},
  };
  if(snapshot!==null){
   if(!word(snapshot.core?.word17a0)||!word(snapshot.core.word1904)||!signed(snapshot.core.word1908))throw Error('Saved original native core clock/journal state required');
   for(const key of ['word17a0','word1904','word1908'])core[key]=snapshot.core[key];
   //Previous runtime snapshots exposed only the integer entrypoint, whose
   //constructor remainder stays0. New live-frame snapshots preserve it.
   const remainder=snapshot.core.remainder??0;
   if(!Number.isFinite(remainder)||Math.fround(remainder)!==remainder||remainder<0||remainder>=1)throw Error('Saved original native frame fraction required');
   core.remainder=remainder;
  }
  nativeSetCorePeriods(core.periods,core.word17a0);
  if(snapshot?.core.periodFractions!==undefined||snapshot?.core.periodCycles!==undefined){
   const {periodFractions,periodCycles}=snapshot.core,count=core.periods.keys.length;
   if(!Array.isArray(periodFractions)||!Array.isArray(periodCycles)||periodFractions.length!==count||periodCycles.length!==count||
      [...periodFractions,...periodCycles].some(value=>!Number.isFinite(value)||Math.fround(value)!==value))throw Error('Saved original native frame period storage required');
   core.periods.fractions=[...periodFractions];core.periods.cycles=[...periodCycles];
  }else if(core.remainder!==0)throw Error('Fractional native frame save requires its exact period storage');
  const sinks=this.hiddenSinks=new NativeHiddenSinks({hidden,globals,core,registry:this.registry,unitResources:units.resources.assets,sinkHandlerIndices:index=>{
   if(typeof this.transport?.sinkHandlerIndices!=='function')throw Error('Actual shared sink-to-transport registration required');
   return this.transport.sinkHandlerIndices(index);
  }});
  const housing=assets.residentialCreation!==undefined||assets.residentialConstruction!==undefined;
  if(snapshot?.residential&&!housing)throw Error('Saved original residential runtime requires its source owners');
  if(housing){
   if(assets.residentialCreation?.format!==1||assets.residentialConstruction?.format!==1||!state.nativeMaps||typeof state.terrain?.height!=='function')throw Error('Actual residential creation/construction, maps and terrain required');
   //Atomic City restore prepares new owners before publishing nextState.
   //After attachment, edits keep reading the SAME live City collections.
   const owner=Object.create(city);for(const key of ['nativeUnits','nativeHidden','nativeGlobals','nativeMaps','lots','roads','terrain'])Object.defineProperty(owner,key,{enumerable:true,get:()=>state.nativeUnits===city.nativeUnits?city[key]:state[key]});
   this.residentialCity=owner;
   this.lotSinks=new NativeCityLotSinks({city:owner,creation:assets.residentialCreation,construction:assets.residentialConstruction,sharedSinks:sinks,frameForLot:nativeCityLotFrameProvider(city.catalog,(x,y)=>owner.terrain.height(x,y))});
  }
  if(snapshot!==null)sinks.restore(snapshot.hiddenSinks,{bindExternal:saved=>{if(!this.lotSinks)throw Error('Actual saved residential core owner required');return this.lotSinks.restoreBinding(saved);}});
  this.phase=new NativeHiddenUnitPhase({hidden,core,
   registerSinks:(record,slot)=>sinks.register(record,slot),refreshSinks:(record,slot,includeLimit)=>sinks.refresh(record,slot,includeLimit),
   resetUnit:slot=>sinks.resetRetired(slot),snapshot:snapshot?.phase??null,
  });
  if(typeof sinks.bindResourceRevisions==='function')sinks.bindResourceRevisions({
   get:slot=>this.phase.metadata.get(slot)?.resourceRevision,
   set:(slot,value)=>{const meta=this.phase.metadata.get(slot);if(!meta||!word(value))throw Error('Actual selected Unit resource revision required');meta.resourceRevision=value;},
  });
  this.transport=createTransport({city,state,assets,core,pool:this.pool,registry:this.registry,hiddenSinks:sinks,lotSinks:this.lotSinks??null,phase:this.phase,randomStates:this.randomStates,snapshot:snapshot?.transport??null});
  if(!this.transport||['entryIndex','canReach','sinkHandlerIndices','dispatch','advanceTick','snapshot'].some(key=>typeof this.transport[key]!=='function'))throw Error('Actual shared native transport startup, route, movement and persistence owners required');
  for(const world of [this.transport.carWorld,this.transport.pedestrianWorld])if(world&&(world.core!==core||world.pool!==this.pool))throw Error('Native traffic transport ownership differs');
  if(snapshot===null)for(const[slot,record]of hidden.records)sinks.register(record,slot);
  if(housing){
   this.residential=new NativeCityResidentialRuntime({city:this.residentialCity,creation:assets.residentialCreation,construction:assets.residentialConstruction,soundAliases:assets.unitSoundAliases,transportDeliveryProperties:assets.transportDeliveryProperties,transportEntryAliases:assets.transportEntryAliases,coreTransportEntries:assets.coreTransportEntries,homeCompletion:assets.homeCompletion,retirement:assets.residentialRetirement,workerPrograms:assets.workerPrograms,hiddenPhase:this.phase,core,pool:this.pool,registry:this.registry,sharedSinks:sinks,lotSinks:this.lotSinks,transport:this.transport,randomState:this.randomStates.scene,snapshot:snapshot?.residential??null});
   this.residential.homes.reconcile();
  }
  const ownedCity={nativeHidden:hidden,nativeUnits:units,nativeGlobals:globals};
  this.immigration=new NativeImmigrationWorld({city:ownedCity,hidden,definitions,core,pool:this.pool,owners:{
   ruleIndex:key=>this.registry.ruleIndex(parseInt(key,16)),entryIndex:key=>this.transport.entryIndex(key),
   canReach:(rule,context,record)=>this.transport.canReach(rule,context,record),
   afterRule:(record,rule,result)=>{
    this.phase.markResourceChanges(record,result);
    if(result.ok)this.phase.beforeSuccessAction(record,rule,result.applied);
    else this.phase.beforeFailureAction(record,rule,result.applied);
   },
  }});
  this.periodicState=snapshot===null?{queue:[],processed:0}:clone(snapshot.periodic);
  const creation=this.phase.creationOwners();
  this.periodic=new NativeUnitPeriodicWorld({core,state:this.periodicState,randomState:this.randomStates.trigger,owners:{
   prepareUnits:()=>{this.phase.prepareUnits();this.residential?.homes.prepareUnits();},
   units:()=>[...[...hidden.records].sort(([a],[b])=>a-b).map(([unitIndex,record])=>{
    const profile=definitions.assets[record.definition];
    return{unitIndex,record,profile,rules:definitions.rules,scheduleFor:instance=>{
     const rule=definitions.rules[profile.periodic[instance].rule];
     return specializeRuleSchedule({...rule,propertyOperations:rule.propertyOperations.filter(op=>op.opId===0)},profile.floatProperties).schedule;
    }};
   }),...this.residential?.homes.periodicUnits()??[]].sort((a,b)=>a.unitIndex-b.unitIndex),
   unitStamp:slot=>units.pool.stamp574(slot),
   cacheWord:(slot,instance)=>hidden.records.has(slot)?hidden.countCacheWord(hidden.records.get(slot).root.runtime.reference,instance):this.residential.homes.cacheWord(slot,instance),
   runRule:(slot,instance)=>{
    if(!hidden.records.has(slot))return this.residential.homes.runRule(slot,instance);
    const record=hidden.records.get(slot);
    if(record.definition==='unit-e5b99030')return nativeRunRegionalMarkerBirth({city:ownedCity,core,unitIndex:slot,maps:assets.maps,owners:{
     beforeSuccessAction:(source,rule,count)=>this.phase.beforeSuccessAction(source,rule,count),
     requestDeletion:(source,reference)=>this.phase.requestDeletion(source,reference),creation,
    }});
    const root=definitions.assets[record.definition].periodic[instance].rule;
    if(!supportedRoots.has(root)&&nativeUnitRuleControlEligible(definitions.rules[root],{localFlags:record.root.localFlags,globalFlags:globals.controlWords})){
     this.unsupportedRules.add(root);
     return{ok:false,reason:'native-rule-coverage',rule:root};
    }
    return this.immigration.runRule(slot,root);
   },
   boundTransaction:slot=>core.units[slot]?.boundTransaction??-1,
   completeTransaction:id=>this.transport.completeTransaction(id),
   emitUnitEvent:(event,slot,arg)=>this.transport.emitUnitEvent(event,slot,arg),
   setBoundTransaction:(slot,value)=>{const unit=core.units[slot];if(!unit)throw Error('Actual post-rule source Unit required');unit.boundTransaction=value;},
  }});
 }

 advanceUnitTick(){
  this.core.word17a0=(this.core.word17a0+1)>>>0;
  nativeSetCorePeriods(this.core.periods,this.core.word17a0);
  const collected=this.periodic.collect(),processed=this.periodic.processAll();
  return{collected,processed};
 }

 advanceHandlers(delta){
  //005E9B90/005E9C90 set+188C around all handler+20 calls. This is
  //different from+3F8's completion suppression and+406's observer guard.
  this.core.transportFrameActive=true;
  try{this.transport.advanceTick(delta);this.residential?.world.stepSignals(delta);}finally{this.core.transportFrameActive=false;}
 }

 flushPendingCommands(){
  //005E76A0's actual zero-length command deque returns at005E7A1E.
  //The selected owner registers no original undo/replay command objects;
  //its journal bytes and the browser's city-edit log are different owners.
  if(!Array.isArray(this.pendingCommands)||this.pendingCommands.length)throw Error('Original native queued command execution is not bound');
 }

 advanceTick(){
  //Original integer entrypoint corevtable+54→005E9C90. Its handlers
  //consume ticks/tickRate BEFORE005E5710 runs integer Unit phases.
  if(this.core.busy)return{ticks:0,fraction:this.core.remainder,collected:0,processed:0};
  this.advanceHandlers(Math.fround(1/this.assets.clock.tickRate));
  this.transport.dispatch();
  this.flushPendingCommands();
  const drained=this.periodic.processAll();
  const result=this.advanceUnitTick();
  result.processed+=drained;
  nativeAdvanceCorePeriods(this.core.periods,this.core.remainder);
  this.transport.dispatch();
  this.transport.finishFrame?.(Math.fround(1/this.assets.clock.tickRate));
  this.journal.length=0;
  return{ticks:1,fraction:this.core.remainder,...result};
 }

 advanceFrame(delta){
  //Original live entrypoint corevtable+50→005E9B90, then005E54D0.
  //The caller supplies the EXISTING central RAF's scaled game seconds;
  //no timer, wall clock, separate agent clock or renderer mutation exists.
  if(this.core.busy)return{ticks:0,fraction:this.core.remainder,collected:0,processed:0};
  const f=Math.fround;
  if(!Number.isFinite(delta)||!Number.isFinite(f(delta))||delta<0)throw Error('Original nonnegative native live-frame delta required');
  if(this.core.unitEventRefreshPending)throw Error('Original all-Unit event11 refresh is not bound');
  delta=f(delta);
  const elapsed=f(f(this.assets.clock.tickRate)*delta),total=f(elapsed+this.core.remainder),ticks=nativeCorePeriodFloorFloat(total);
  if(!Number.isInteger(ticks)||ticks<0||ticks>65536)throw Error('Original native live-frame integer budget exceeded');
  this.transport.dispatch();
  this.advanceHandlers(delta);
  this.transport.dispatch();
  this.flushPendingCommands();
  this.core.remainder=total;
  let collected=0,processed=0;
  for(let tick=0;tick<ticks;tick++){
   //005E1DD0's selected queue drain precedes each new Unit collection.
   processed+=this.periodic.processAll();
   const result=this.advanceUnitTick();collected+=result.collected;processed+=result.processed;
  }
  this.core.remainder=f(total-ticks);
  if(ticks===0){
   //005E1D30 can consume already-collected selected candidates on frames
   //without a new integer tick. The selected consumer is unbounded.
   processed+=this.periodic.processAll();
   nativeAdvanceCorePeriods(this.core.periods,elapsed);
  }else nativeAdvanceCorePeriods(this.core.periods,this.core.remainder);
  this.transport.dispatch();
  //The command stream is an in-memory frame journal, separate from durable
  //City state. Retaining all historical command bytes would grow without bound.
  this.transport.finishFrame?.(delta);
  this.journal.length=0;
  return{ticks,fraction:this.core.remainder,collected,processed};
 }

 snapshot(){return{format:1,origin:{...this.origin},registry:clone(this.registry.mapping),
  core:{word17a0:this.core.word17a0,word1904:this.core.word1904,word1908:this.core.word1908,remainder:this.core.remainder,
   periodFractions:[...this.core.periods.fractions],periodCycles:[...this.core.periods.cycles]},
  randomStates:clone(this.randomStates),pool:poolSnapshot(this.pool),periodic:clone(this.periodicState),
  phase:this.phase.snapshot(),hiddenSinks:this.hiddenSinks.snapshot(),transport:this.transport.snapshot(),
  ...(this.residential?{residential:this.residential.snapshot()}:{}),
 };}

 bridge(){const bridge=new NativeCityTraffic({city:this.city,ownerState:this.state,core:this.core,pool:this.pool,
  carWorld:this.transport.carWorld??null,pedestrianWorld:this.transport.pedestrianWorld??null,
  advanceTick:()=>this.advanceTick(),advanceFrame:delta=>this.advanceFrame(delta),snapshot:()=>this.snapshot(),
 });bridge.citizenRuntime=this;bridge.preflightLotRetirement=lotIds=>this.residential?.preflight(lotIds)??{ok:true};return bridge;}
}

//This is the exact callback consumed by City's fresh/atomic-restore hooks.
export function createNativeCitizenRuntimeFactory({assets,hostSeeds,createTransport}){
 return({city,state,snapshot})=>new NativeCitizenRuntime({city,state,assets,hostSeeds,createTransport,snapshot}).bridge();
}
