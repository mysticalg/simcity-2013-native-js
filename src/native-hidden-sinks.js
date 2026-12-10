import {initializeResourceBins} from './resource-init.js';
import {nativeRegisterCoreUnitSinks} from './core-sink-registration.js';
import {nativeRefreshCoreUnitSinks} from './core-sink-refresh.js';
import {coreTargetInitialPosition} from './city-transport-runtime.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;

// Selected hidden Units have no secondary/connected children in the recovered
// declarations. Their views alias the real saved inventories, flags and frames;
// target capacity never comes from a second copy of their resource amounts.
export class NativeHiddenSinks{
 constructor({hidden,globals,core,registry,sinkHandlerIndices,unitResources={}}){
  if(!hidden?.records||!hidden.pool||!Array.isArray(globals?.controlWords)||globals.controlWords.length!==2||!globals.controlWords.every(word)||
   !Array.isArray(core?.units)||typeof registry?.bindingsFor!=='function'||typeof sinkHandlerIndices!=='function')throw Error('Actual hidden Unit, global controls, core and sink registry ownership required');
  for(const name of ['targetRecords','sinkObservers','sinkHandlers'])if(!Array.isArray(core[name]))throw Error('Original core sink storage required');
  if(!core.targetPool||!Array.isArray(core.targetPool.free)||!signed(core.targetPool.size)||core.targetPool.size<0)throw Error('Original core target pool required');
  Object.assign(this,{hidden,globals,core,registry,sinkHandlerIndices});
  this.resourceDefinitions={...unitResources,...hidden.definitions.resourceDefinitions.assets};
  this.definitions=[];this.byAsset=new Map();this.views=new Map();this.retiredViews=new Map();this.resourceRevisions=null;
  if(Object.hasOwn(core,'globalControlWords'))throw Error('Core global controls already have an owner');
  Object.defineProperty(core,'globalControlWords',{get:()=>globals.controlWords,configurable:true});
  this.providers={sinkDefinition:index=>registry.sinkDefinition(index),unitDefinition:index=>{
   const definition=this.definitions[index];if(!definition)throw Error('Original hidden Unit definition index required');return definition;
  },connectedUnitIndices:slot=>{
   const view=this.current(slot),root=view.record.root;
   if(root.connected.length||root.children.length||view.unit.connectedIndices.length)throw Error('Original connected Unit enumeration is not bound for this profile');
   return[];
  },sinkHandlerIndices};
 }
 current(slot){
  const record=this.hidden.records.get(slot),view=this.views.get(slot);
  if(view?.external){
   if(!view.external.isCurrent()||this.core.units[slot]!==view.unit||this.hidden.pool.resolve(view.record.root.runtime.reference)!==slot)throw Error('Current shared lot core Unit required');
   return view;
  }
  if(!record||this.hidden.get(record.root.runtime.reference)!==record||view?.record!==record||this.core.units[slot]!==view.unit)throw Error('Current shared hidden core Unit required');
  return view;
 }
 bindResourceRevisions(owner){
  if(typeof owner?.get!=='function'||typeof owner.set!=='function')throw Error('Actual shared Unit resource revision owner required');
  this.resourceRevisions=owner;return this;
 }
 definition(asset){
  let index=this.byAsset.get(asset);if(index!==undefined)return index;
  const source=this.resourceDefinitions[asset];
  if(!source||this.registry.catalogue.assets[asset]?.unit!==source.unit)throw Error('Original selected Unit declaration required');
  const initialized=initializeResourceBins(source).bins;
  const bins=[...initialized.bins].map(([id,row])=>({resourceIndex:this.registry.resourceIndex(id),amount:row.amount,capacity:row.capacity}));
  if(bins.some(bin=>bin.resourceIndex<0))throw Error('Hidden resource is missing from actual shared reference registry');
  const definition={asset,deliveryBindings:this.registry.bindingsFor(asset,bins)};
  index=this.definitions.length;this.definitions.push(definition);this.byAsset.set(asset,index);return index;
 }
 bind(record,slot){
  if(this.hidden.records.get(slot)!==record||this.hidden.get(record.root.runtime.reference)!==record||record.root.runtime.reference.slot!==slot||
   record.root.connected.length||record.root.children.length||this.core.units[slot]!==undefined)throw Error('New actual unconnected hidden Unit/core slot required');
  const definitionIndex=this.definition(record.asset),frame=record.transform;
  const bins=[...record.root.local.bins].map(([id,row])=>({resourceIndex:this.registry.resourceIndex(id),
   get amount(){return row.amount;},set amount(value){row.amount=value;},get capacity(){return row.capacity;},set capacity(value){row.capacity=value;}}));
  if(bins.some(bin=>bin.resourceIndex<0))throw Error('Current hidden resource is missing from actual shared reference registry');
  const registry=this.registry,owner=this;let initialRevision=0;
  const unit={definitionIndex,definitionId:definitionIndex,binEntries:bins,connectedIndices:[],deliveryRules:this.definitions[definitionIndex].deliveryBindings.map(()=>({targetIndex:-1,instanceIndex:-1})),
   get instance2ac(){return record.root.runtime.propertySelector;},
   get activeByte(){return record.bytes['64'];},
   get controlWords(){return[Number(record.root.localFlags&0xffffffffn),Number(record.root.localFlags>>32n)];},
   get flags204(){return Number(record.root.localFlags>>32n);},
   get binChanges(){return owner.resourceRevisions?owner.resourceRevisions.get(slot):initialRevision;},
   set binChanges(value){if(!word(value))throw Error('Original Unit resource revision required');if(owner.resourceRevisions)owner.resourceRevisions.set(slot,value);else initialRevision=value;},
   get boundTransaction(){return record.boundTransaction;},set boundTransaction(value){record.boundTransaction=value;},
   get ruleInstances(){return(record.ruleInstances??record.clocks.map(row=>row.rule)).map(id=>registry.ruleIndex(parseInt(id,16)));},
   frame:{get flags(){return frame.flags;},get revision(){return frame.revision;},get scale(){return frame.scale;},get position(){return frame.position;},get axes(){return frame.basis;}},
  };
  this.views.set(slot,{record,unit});this.core.units[slot]=unit;return unit;
 }
 register(record,slot){
  this.bind(record,slot);
  return nativeRegisterCoreUnitSinks(this.core,slot,coreTargetInitialPosition,this.providers);
 }
 bindExternal(record,slot,unit,owner,isCurrent){
  if(owner?.kind!=='lot'||!signed(owner.lotId)||owner.lotId<0||!signed(owner.nodeId)||owner.nodeId<0||typeof isCurrent!=='function'||!isCurrent()||
   this.hidden.pool.resolve(record?.root?.runtime?.reference)!==slot||this.hidden.records.has(slot)||this.core.units[slot]!==undefined||
   unit?.definitionIndex!==this.definition(record.asset)||!Array.isArray(unit.deliveryRules)||unit.deliveryRules.length!==this.definitions[unit.definitionIndex].deliveryBindings.length)
   throw Error('Actual external lot Unit, shared definition and core slot required');
  this.views.set(slot,{record,unit,external:{owner:structuredClone(owner),isCurrent}});this.core.units[slot]=unit;return unit;
 }
 registerExternal(record,slot,unit,owner,isCurrent){
  this.bindExternal(record,slot,unit,owner,isCurrent);
  return nativeRegisterCoreUnitSinks(this.core,slot,coreTargetInitialPosition,this.providers);
 }
 refresh(record,slot,includeLimit){
  if(this.current(slot).record!==record)throw Error('Actual current hidden Unit required for sink refresh');
  return nativeRefreshCoreUnitSinks(this.core,slot,includeLimit,this.providers);
 }
 resetRetired(slot){
  const view=this.views.get(slot),saved=this.retiredViews.get(slot),stamp=view?.record.root.runtime.reference.stamp??saved?.stamp;
  if(!word(stamp)||this.hidden.records.has(slot)||this.hidden.pool.stamp574(slot)===stamp||
   (view&&(view.unit.deliveryRules.some(binding=>binding.targetIndex>=0)||this.core.units[slot]!==view.unit))||(!view&&this.core.units[slot]!==undefined))
   throw Error('Original retired target-free hidden Unit reset required');
  this.views.delete(slot);this.retiredViews.delete(slot);delete this.core.units[slot];
 }
 snapshot(){
  const units=[],retiredUnits=[...this.retiredViews].map(([slot,row])=>({slot,...row}));
  for(const[slot,view]of this.views){
   const stamp=view.record.root.runtime.reference.stamp;
   if(!view.external&&!this.hidden.records.has(slot)){
    if(view.record.definition!=='unit-e5b99030'||this.hidden.pool.stamp574(slot)===stamp||view.unit.deliveryRules.some(binding=>binding.targetIndex>=0))throw Error('Unsupported retired original sink ownership');
    retiredUnits.push({slot,stamp});continue;
   }
   this.current(slot);units.push({slot,stamp,definitionIndex:view.unit.definitionIndex,binChanges:view.unit.binChanges,deliveryRules:structuredClone(view.unit.deliveryRules),
    ...(view.external?{owner:structuredClone(view.external.owner),boundTransaction:view.unit.boundTransaction,ruleInstances:[...view.unit.ruleInstances]}:{})});
  }
  units.sort((a,b)=>a.slot-b.slot);retiredUnits.sort((a,b)=>a.slot-b.slot);
  return{format:1,definitions:this.definitions.map(definition=>definition.asset),units,
   retiredUnits,targetPool:structuredClone(this.core.targetPool),targetRecords:structuredClone(this.core.targetRecords)};
 }
 restore(snapshot,{bindExternal}={}){
  if(snapshot?.format!==1||this.views.size||this.definitions.length||!Array.isArray(snapshot.definitions)||new Set(snapshot.definitions).size!==snapshot.definitions.length||
   !Array.isArray(snapshot.units)||!Array.isArray(snapshot.retiredUnits)||!Array.isArray(snapshot.targetRecords)||!signed(snapshot.targetPool?.size)||snapshot.targetPool.size<0||snapshot.targetRecords.length!==snapshot.targetPool.size||
   !Array.isArray(snapshot.targetPool.free)||snapshot.targetPool.free.some(index=>!signed(index)||index<0||index>=snapshot.targetPool.size)||new Set(snapshot.targetPool.free).size!==snapshot.targetPool.free.length)
   throw Error('Canonical original hidden target state and fresh restore owner required');
  const seen=new Set(),free=new Set(snapshot.targetPool.free),finite=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));
  // Definitions are reconstructed in their saved browser ordinal order.
  for(const asset of snapshot.definitions)this.definition(asset);
  for(const saved of snapshot.units){
   let record=this.hidden.records.get(saved?.slot);
   if(saved?.owner!==undefined){
    if(typeof bindExternal!=='function')throw Error('Original saved external lot Unit owner required');
    const external=bindExternal(saved);this.bindExternal(external.record,saved.slot,external.unit,saved.owner,external.isCurrent);record=external.record;
    if(external.unit.boundTransaction!==saved.boundTransaction||!Array.isArray(saved.ruleInstances)||saved.ruleInstances.some(index=>!signed(index)||index<0)||JSON.stringify(external.unit.ruleInstances)!==JSON.stringify(saved.ruleInstances))throw Error('Original saved external rule-instance ownership differs');
   }
   const definition=this.definitions[saved?.definitionIndex];
   if(!record||seen.has(saved.slot)||!word(saved.binChanges)||saved.stamp!==record.root.runtime.reference.stamp||definition?.asset!==record.asset||
    !Array.isArray(saved.deliveryRules)||saved.deliveryRules.length!==definition.deliveryBindings.length||
    saved.deliveryRules.some(binding=>!signed(binding?.targetIndex)||binding.targetIndex< -1||binding.targetIndex>=snapshot.targetPool.size||free.has(binding.targetIndex)||!signed(binding.instanceIndex)||binding.instanceIndex< -1))
    throw Error('Saved original hidden Unit target bindings differ');
   seen.add(saved.slot);
  }
  for(const row of snapshot.retiredUnits){
   if(!signed(row?.slot)||row.slot<0||seen.has(row.slot)||!word(row.stamp)||this.hidden.records.has(row.slot)||!this.hidden.pool.allocated(row.slot)||this.hidden.pool.stamp574(row.slot)===row.stamp)throw Error('Invalid original pending marker reset snapshot');
   seen.add(row.slot);
  }
  for(let index=0;index<snapshot.targetRecords.length;index++){
   const target=snapshot.targetRecords[index];
   if(!target||!['sinkIndex','unitIndex','ruleIndex','capacity','limit10'].every(key=>signed(target[key]))||
    !Array.isArray(target.position)||target.position.length!==3||!target.position.every(finite))throw Error('Invalid original target record snapshot');
   if(free.has(index))continue;
   const unit=snapshot.units.find(unit=>unit.slot===target.unitIndex),definition=this.definitions[unit?.definitionIndex],binding=definition?.deliveryBindings[target.ruleIndex];
   if(!unit||unit.deliveryRules[target.ruleIndex]?.targetIndex!==index||binding?.sinkIndex!==target.sinkIndex)
    throw Error('Original target snapshot refers to a different Unit or binding');
  }
  for(const saved of snapshot.units){const unit=saved.owner?this.views.get(saved.slot).unit:this.bind(this.hidden.records.get(saved.slot),saved.slot);unit.deliveryRules=structuredClone(saved.deliveryRules);unit.binChanges=saved.binChanges;}
  for(const {slot,stamp}of snapshot.retiredUnits)this.retiredViews.set(slot,{stamp});
  this.core.targetPool=structuredClone(snapshot.targetPool);this.core.targetRecords=structuredClone(snapshot.targetRecords);return this;
 }
}
