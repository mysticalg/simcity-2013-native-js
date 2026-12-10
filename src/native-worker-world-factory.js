import {NativeWorkerWorld} from './native-worker-world.js';
import {nativeCarShapeInputs,nativeInitializeCarShapeTable} from './car-shape-table.js';
import {nativeCarAdmissionProperties} from './car-admission-properties.js';
import {nativeUnitPathProperties} from './unit-path-loader.js';
import {nativeBindCarActorViews} from './car-actor-views.js';
import {nativeValidateSavedCarActorStorage} from './car-actor-allocation.js';
import {nativeCarAgentTest} from './car-agent-tests.js';
import {nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {NativeCarSinkRegistration} from './car-sink-registration.js';
import {nativeRoadKeyArray} from './road-connection-mask.js';
import {NativeWorkerGraphics} from './native-worker-graphics.js';
import {resolveNativeUnitPropertyView} from './unit-property-views.js';

const CAR=0x54abdf8c,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
const hex=n=>n.toString(16).padStart(8,'0');
const clone=value=>JSON.parse(JSON.stringify(value));
const required=(value,names,label)=>{
 if(!value||names.some(key=>typeof value[key]!=='function'))
  throw Error('Actual original '+label+' owner required: '+names.filter(key=>typeof value?.[key]!=='function').join(', '));
};
function typed(record,fields){
 if(record===null)return null;
 if(!record?.properties||!Array.isArray(fields)||fields.some(field=>!Object.hasOwn(record.properties,field)))
  throw Error('Recovered original worker property container required');
 return {get(identity){
  if(!word(identity)||!fields.includes(hex(identity)))throw Error('Original worker property has not been recovered');
  return record.properties[hex(identity)];
 }};
}
function validReference(pair){return Array.isArray(pair)&&pair.length===2&&pair.every(word);}

// Concrete shared core/Unit/metadata adapters. The remaining road and graphics
// interfaces are their actual owning objects, rather than twenty independent
// caller-provided answers about eligibility, source identity or destinations.
export class NativeWorkerSourceOwners{
 constructor({core,pool,registry,hiddenSinks,assets,roadRuntime,graphics,entryKeys}){
  if(core?.transactions!==pool?.transactions||core.deferred!==pool?.queue||
   hiddenSinks?.core!==core||hiddenSinks.registry!==registry||
   assets?.workerWorldProperties?.role!=='original-worker-world-properties'||
   assets?.citizenUnitProperties?.format!==1||!Array.isArray(entryKeys))
   throw Error('Actual shared worker core, Unit views and recovered metadata required');
  required(roadRuntime,['contextForSink','attachSource','notifyRouteChange'],'worker road runtime');
  required(graphics,['unitForIndex','consumeSpawnPose','notifySink'],'worker Unit graphics');
  this.core=core;this.pool=pool;this.registry=registry;this.hiddenSinks=hiddenSinks;
  this.assets=assets;this.roadRuntime=roadRuntime;this.graphics=graphics;this.entryKeys=entryKeys;
  this.entryIndices=new Map(entryKeys.map((key,index)=>[parseInt(key.split(':')[1],16),index]));
  this.unitViews=new WeakMap();this.sinkViews=new Map();this.scenes=new WeakMap();this.propertyViews=new Map();
  this.graphicsSets={...assets.creation?.graphicsPropertySets,...assets.construction?.graphicsPropertySets};
  this.handlerIndices=new Map();this.world=null;this.carSinks=null;
  this.owners={
   resolveHandler:identity=>this.handlerIndices.get(identity)??-1,
   unitStamp:slot=>this.hiddenSinks.hidden.pool.stamp574(slot),
   canReach:(rule,context,record)=>this.canReach(rule,context,record),
   transactionUnit:(id,offset)=>{const slot=this.transactionUnitIndex(id,offset);return slot<0?null:this.unitForIndex(slot);},
   transactionUnitIndex:(id,offset)=>this.transactionUnitIndex(id,offset),
   unitReference:slot=>this.unitReference(slot),unitReferenceIndex:pair=>this.unitReferenceIndex(pair),
   unitForIndex:slot=>this.unitForIndex(slot),unitForReference:pair=>{const slot=this.unitReferenceIndex(pair);return slot<0?null:this.unitForIndex(slot);},
   unitDefinitionProperties:definition=>this.unitDefinitionProperties(definition),
   prepareUnitScene:(unit,filter)=>this.prepareUnitScene(unit,filter),
   resolveUnitScene:(reference,definition,selector)=>this.resolveUnitScene(reference,definition,selector),
   resolveUnitSceneForUnit:unit=>this.prepareUnitScene(unit,0x03106c2e),
   entryProperties:entry=>nativeCarAdmissionProperties(this.assets.carAdmissionProperties,'entries',this.entryKeys[entry],'simulation'),
   resolveEntry:identity=>this.entryIndices.get(identity)??-1,
   sinkForIndex:sink=>this.sinkForIndex(sink),
   notifySink:(id,sink)=>this.graphics.notifySink(id,sink),
   unregisterScene:id=>this.graphics.removeTransaction?.(id),
   visualUnitForIndex:slot=>{
    const unit=this.unitForIndex(slot);return unit===null?null:this.graphics.unitForIndex(slot,this.unitReference(slot),unit);
   },
   consumeSpawnPose:(unit,sink)=>this.graphics.consumeSpawnPose(unit,sink),
   resourceIndex:identity=>registry.resourceIndex(identity),resourceIdentity:resource=>registry.resourceIdentity(resource),
   contextForSink:(sink,create)=>roadRuntime.contextForSink(sink,create),
   reservationTarget:key=>this.reservationTarget(key),reservationLimit:key=>this.reservationTarget(key).capacity,
   reservationCounter:key=>this.carSinks?.targetPoints.get(key)?.[0]??null,
   notifyRouteChange:(context,path)=>roadRuntime.notifyRouteChange(context,path),
   connectionTypeForKey:identity=>roadRuntime.registration.byIdentity.get(identity)??-1,
   ruleForIndex:rule=>{
    const id=registry.mapping.rules[rule];return id===undefined?null:this.hiddenSinks.hidden.definitions.rules[hex(id)]??null;
   },
   isUnitPresent:slot=>{
    if(!this.hiddenSinks.hidden.pool.allocated(slot)||!this.hiddenSinks.views.has(slot))return false;
    this.hiddenSinks.current(slot);return true;
   },
  };
 }
 unitReference(slot){
  const ref=this.hiddenSinks.hidden.pool.reference(slot);
  return ref===null?null:[ref.slot,ref.stamp];
 }
 unitReferenceIndex(pair){
  if(!validReference(pair))throw Error('Original two-word Unit lifetime reference required');
  return this.hiddenSinks.hidden.pool.resolve({slot:pair[0],stamp:pair[1]});
 }
 transactionUnitIndex(id,offset){
  const tx=this.pool.transactions.get(id);
  if(!tx)return -1;
  if(offset!==8&&offset!==16)throw Error('Original transaction origin/current reference offset required');
  const pair=offset===8?[tx.sourceUnit,tx.sourceStamp]:tx.reference10;
  // Signed -1 and uint FFFFFFFF name the same original invalid slot.
  if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||!word(pair[1]))throw Error('Original transaction Unit lifetime reference required');
  return this.unitReferenceIndex([pair[0]>>>0,pair[1]]);
 }
 unitForIndex(slot){
  const hidden=this.hiddenSinks.hidden;
  if(!index(slot)||!hidden.pool.allocated(slot))return null;
  const view=this.hiddenSinks.views.get(slot);
  if(!view)throw Error('Original worker Unit core-view coverage is unavailable for slot '+slot);
  this.hiddenSinks.current(slot);
  if(this.unitViews.has(view.unit))return view.unit;
  const metadata=this.assets.workerWorldProperties.units[view.record.asset],paths=this.assets.citizenUnitProperties.units[view.record.asset];
  if(!metadata||!paths)throw Error('Original worker Unit metadata is unavailable');
  const current=()=>this.unitPropertyView(view,metadata,paths);
  const properties={get:identity=>{
   const {visual,authored}=current();
   if(this.assets.workerWorldProperties.unitFields.includes(hex(identity)))return visual.get(identity);
   if(this.assets.citizenUnitProperties.fields.includes(hex(identity)))return authored.get(identity);
   throw Error('Original worker Unit property has not been recovered');
  },getOwned:identity=>current().authored.getOwned(identity)};
  if(Object.hasOwn(view.unit,'properties'))throw Error('Original worker Unit properties already have a different owner');
  Object.defineProperty(view.unit,'properties',{value:properties,enumerable:false});
  this.unitViews.set(view.unit,{view,properties});
  return view.unit;
 }
 unitPropertyView(view,metadata,paths){
  const selector=view.record.root.runtime.propertySelector,group=view.record.graphicsGroup??0;
  let resource=paths.visualResource.resource,scalarRecord=metadata.visualResource;
  if(selector!==0||group!==0){
   const creation=this.assets.creation,sets=this.graphicsSets;
   const base=sets[creation?.assets?.[view.record.asset]?.graphicsBase];
   if(!base)throw Error('Original selected worker Unit base property registry required');
   const selected=resolveNativeUnitPropertyView(base,group,selector,(instance,owner)=>sets[hex(owner)+':'+hex(instance)]??null);
   resource='00b1b104:'+hex(selected.group)+':'+hex(selected.instance);
   scalarRecord=this.assets.workerWorldProperties.unitViews?.[resource];
   if(!scalarRecord)throw Error('Original selected worker Unit typed property coverage is unavailable: '+resource);
  }
  if(!this.propertyViews.has(resource))this.propertyViews.set(resource,{
   visual:typed(scalarRecord,this.assets.workerWorldProperties.unitFields),
   authored:nativeUnitPathProperties(this.assets.citizenUnitProperties,resource),resource});
  return this.propertyViews.get(resource);
 }
 unitDefinitionProperties(definition){
  const asset=this.hiddenSinks.definitions[definition]?.asset;
  const metadata=this.assets.workerWorldProperties.units[asset];
  if(!metadata)throw Error('Original worker Unit definition metadata is unavailable');
  return typed(metadata.unitResource,this.assets.workerWorldProperties.unitFields);
 }
 sinkForIndex(sink){
  const actual=this.registry.sinkDefinition(sink);
  if(this.sinkViews.has(sink))return this.sinkViews.get(sink);
  const metadata=this.assets.workerWorldProperties.sinks[hex(actual.identity)];
  if(!metadata)throw Error('Original worker sink metadata is unavailable');
  const value={identity:actual.identity,logicalProperties:typed(metadata.logical,this.assets.workerWorldProperties.sinkFields)};
  Object.defineProperty(value,'properties',{get:()=>{
   if(metadata.visual===null)throw Error('Original worker sink visual-resource fallback has not been recovered: '+hex(actual.identity));
   return typed(metadata.visual,this.assets.workerWorldProperties.sinkFields);
  }});
  this.sinkViews.set(sink,value);return value;
 }
 prepareUnitScene(unit,filter){
  if(filter!==0x03106c2e)throw Error('Original Vehicle scene creation filter required');
  const known=this.unitViews.get(unit);if(!known)throw Error('Actual worker Unit properties must own its scene');
  const selector=known.view.record.root.runtime.propertySelector;
  const resource=this.unitPropertyView(known.view,this.assets.workerWorldProperties.units[known.view.record.asset],this.assets.citizenUnitProperties.units[known.view.record.asset]).resource;
  const old=this.scenes.get(unit);
  if(old?.selector===selector&&old.resource===resource)return old.scene;
  required(this.roadRuntime,['prepareUnitScene'],'worker generated-connector scene');
  const created=this.roadRuntime.prepareUnitScene(unit,unit.properties,filter);
  if(created.status===1)throw Error('Original authored worker path declarations are invalid');
  const scene={properties:unit.properties,graph:created.graph,pathSamples:created.pathSamples};
  this.scenes.set(unit,{selector,resource,scene});return scene;
 }
 resolveUnitScene(reference,definition,selector){
  const slot=this.unitReferenceIndex(reference);if(slot<0)return null;
  const unit=this.unitForIndex(slot);if(unit.definitionId!==definition||unit.instance2ac!==selector)return null;
  return this.prepareUnitScene(unit,0x03106c2e);
 }
 reservationTarget(key){
  const pool=this.core.targetPool;
  if(!index(key)||key>=pool.size||pool.free.includes(key))throw Error('Actual registered worker sink target required');
  const target=this.core.targetRecords[key];if(!target)throw Error('Original worker sink target record required');return target;
 }
 canReach(rule,context,record){
  if(rule?.handlerId!==CAR)throw Error('Original non-Vehicle agent-test handler is not bound');
  const source=record??[...this.hiddenSinks.views.values()].find(value=>value.record.root.local===context?.local)?.record;
  const reference=source?.root.runtime.reference;
  if(!reference||this.hiddenSinks.hidden.pool.resolve(reference)!==reference.slot||this.hiddenSinks.current(reference.slot).record!==source)throw Error('Actual worker source Unit reference required');
  const unit=this.unitForIndex(reference.slot);
  if(!Array.isArray(rule.agentTests)||!Array.isArray(rule.raw)||rule.raw.length!==36||rule.raw[32]!==rule.agentTests.length)
   throw Error('Original Vehicle agent-test table required');
  for(const test of rule.agentTests)if(nativeCarAgentTest(test,unit,{
   contextForSink:identity=>this.roadRuntime.contextForSink(this.registry.sinkIndex(identity),true),
   attachSource:(context,source)=>this.roadRuntime.attachSource(context,source),
  }))return true;
  if(rule.raw[1]&0x40000000){
   if(!Array.isArray(rule.transports))throw Error('Original Vehicle transport fallback table required');
   return rule.transports.some(row=>{const sink=this.registry.sinkIndex(row.sink);return sink>=0&&(this.roadRuntime.contextForSink(sink,true)?.totalCount??0)>0;});
  }
  return false;
 }
 sinkHandlerIndices(sink){
  const actual=this.registry.sinkDefinition(sink),metadata=this.assets.workerWorldProperties.sinks[hex(actual.identity)];
  const logical=typed(metadata?.logical??null,this.assets.workerWorldProperties.sinkFields);
  if(logical===null)throw Error('Original sink handler property container required');
  const identities=nativeRoadKeyArray(logical,0x0c7cb094).map(key=>key[0]);
  return identities.flatMap(identity=>this.sinkHandlerIndicesByIdentity?.has(identity)?[this.sinkHandlerIndicesByIdentity.get(identity)]:[]);
 }
}

// Source owner injection is narrow: the actual graph/motion and Unit graphics
// aggregates retain their stateful implementations. Registry, lifetime,
// metadata, scene paths, startup, common state and reservations are bound here.
export function createNativeWorkerWorld(context){
 const {core,pool,registry,hiddenSinks,assets,randomStates,roadRuntime,snapshot=null}=context;
 const graphics=context.graphics??new NativeWorkerGraphics(core,randomStates.scene);
 required(roadRuntime,['advanceTick','finishFrame','snapshot','restore','bindWorld'],'worker road frame');
 if(!roadRuntime.roadWorld||!roadRuntime.unitPathState||!roadRuntime.admissionState||!graphics?.sceneCore)
  throw Error('Actual worker road tables, admission state and graphics core required');
 const shapeCatalog=assets.carShapeProperties;
 if(shapeCatalog?.format!==1)throw Error('Recovered original Vehicle shape catalogue required');
 const entryKeys=Object.keys(shapeCatalog.entries).filter(key=>shapeCatalog.entries[key].handler?.value?.[0]===CAR)
  .sort((a,b)=>parseInt(a.split(':')[1],16)-parseInt(b.split(':')[1],16));
 const mapping={format:1,scheme:'unsigned-Vehicle-resource-identity-v1',entries:entryKeys};
 if(snapshot!==null&&JSON.stringify(snapshot.mapping)!==JSON.stringify(mapping))throw Error('Saved original worker entry registry differs');
 const inputs=nativeCarShapeInputs(shapeCatalog,entryKeys),shapes=nativeInitializeCarShapeTable({shapes:[]},entryKeys.length,inputs.globalProperties,inputs);
 const source=new NativeWorkerSourceOwners({...context,graphics,entryKeys});
 const world=new NativeWorkerWorld({definitions:hiddenSinks.hidden.definitions,rules:hiddenSinks.hidden.definitions.rules,
  shapeCatalog,shapes,entryKeys,sinkIds:registry.mapping.sinks,sharedRandom:randomStates.scene,owners:source.owners,
  core,pool,sceneCore:graphics.sceneCore,roadWorld:roadRuntime.roadWorld,unitPathState:roadRuntime.unitPathState,
  admissionState:roadRuntime.admissionState,binIndexSize:()=>registry.mapping.resources.length});
 source.world=world;roadRuntime.bindWorld(world,source);
 graphics.bindWorld?.(world);
 const handler=core.handlers.length;source.handlerIndices.set(CAR,handler);
 core.handlers.push((id,tx)=>world.start(id,tx));
 while(core.completionHandlers.length<handler)throw Error('Original completion handler registry order differs');
 core.completionHandlers.push(id=>world.completeHandler(id));
 source.carSinks=new NativeCarSinkRegistration({core,routing:roadRuntime.routing,defaultConnectionType:roadRuntime.unitPathState.defaultConnectionType,
  owners:source.owners,projectionProviders:roadRuntime.targetProjectionProviders});
 source.sinkHandlerIndicesByIdentity=new Map([[CAR,core.sinkHandlers.length]]);
 core.sinkHandlers.push(source.carSinks.register);
 if(snapshot!==null){
  if(!Array.isArray(snapshot.actors)||!Array.isArray(snapshot.common)||!snapshot.handler||!Array.isArray(snapshot.visualRows)||!Array.isArray(snapshot.visualEntries)||!Array.isArray(snapshot.sinkNotifications)||!Array.isArray(snapshot.targetPoints))
   throw Error('Canonical original worker runtime snapshot required');
  for(const [id,actor]of snapshot.actors){if(!pool.transactions.has(id)||world.actors.has(id))throw Error('Saved worker actor has no current transaction');world.actors.set(id,nativeBindCarActorViews(nativeValidateSavedCarActorStorage(clone(actor))));}
  world.handler.records=new Map(clone(snapshot.common));
  for(const key of ['initialized','active','entries'])world.handler[key]=clone(snapshot.handler[key]);
  roadRuntime.admissionState.entries=world.handler.entries;
  world.visualRows=new Map(clone(snapshot.visualRows));world.visualEntries=new Map(clone(snapshot.visualEntries));world.sinkNotifications=new Map(clone(snapshot.sinkNotifications));
  source.carSinks.targetPoints=new Map(clone(snapshot.targetPoints));
  roadRuntime.restore(snapshot.road,world,source);
 }
 const result={carWorld:world,sourceOwners:source,
  entryIndex:identity=>source.entryIndices.get(identity)??-1,
  canReach:(rule,unitContext,record)=>source.canReach(rule,unitContext,record),
  sinkHandlerIndices:sink=>source.sinkHandlerIndices(sink),
  dispatch:()=>world.dispatch(),advanceTick:delta=>roadRuntime.advanceTick(world,delta),finishFrame:delta=>roadRuntime.finishFrame(delta),
  completeTransaction:id=>nativeQueueCoreTransactionCompletion(core,id),
  snapshot:()=>({format:1,mapping,actors:clone([...world.actors]),common:clone([...world.handler.records]),
   handler:clone({initialized:world.handler.initialized,active:world.handler.active,entries:world.handler.entries}),
   visualRows:clone([...world.visualRows]),visualEntries:clone([...world.visualEntries]),sinkNotifications:clone([...world.sinkNotifications]),
   targetPoints:clone([...source.carSinks.targetPoints]),road:roadRuntime.snapshot(world,source)}),
 };
 return result;
}
