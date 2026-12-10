import {nativeRefreshCoreUnitSinks} from './core-sink-refresh.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)),vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite);
const same=(a,b)=>a?.slot===b?.slot&&a?.stamp===b?.stamp;
function reference(value){if(!signed(value?.slot)||value.slot<0||!word(value.stamp))throw Error('Actual stamped residential Unit reference required');return value;}
function frame(value){if(!word(value?.flags)||!finite(value.scale)||!vector(value.position,3)||!vector(value.axes,9))throw Error('Actual residential Unit world frame required');return value;}

// City-owned residence views over the SAME core target/definition namespace
// as hidden Units. NativeResidentialWorld.place owns allocation/OnCreate;
// this class never creates a reference, seeds residents or changes capacities.
export class NativeCityLotSinks{
 constructor({city,creation,construction,sharedSinks,frameForLot}){
  if(!city?.nativeUnits?.pool||!(city.nativeUnits.lots instanceof Map)||!Array.isArray(city.lots)||creation?.format!==1||construction?.format!==1||
     typeof sharedSinks?.definition!=='function'||!Array.isArray(sharedSinks.definitions)||typeof sharedSinks.registerExternal!=='function'||typeof frameForLot!=='function')throw Error('Actual residential City, shared core sinks and world-frame owner required');
  Object.assign(this,{city,creation,construction,sharedSinks,core:sharedSinks.core,registry:sharedSinks.registry,frameForLot,views:new Map(),world:null});
 }
 source(lotId,ref){
  reference(ref);const lot=this.city.lots.find(lot=>lot.id===lotId),record=this.city.nativeUnits.lots.get(lotId),root=record?.root;
  if(!lot||!record||record.nodes.length!==1||root.connected.length||root.children.length||!same(root.runtime?.reference,ref)||this.city.nativeUnits.pool.resolve(ref)!==ref.slot||typeof root.localFlags!=='bigint'||!this.creation.assets[record.asset]||!this.construction.assets[record.asset])throw Error('Actual live single-node residential lot/root required');
  return {lot,record,root};
 }
 periodicInstances(asset){
  const source=this.city.nativeUnits.resources.assets[asset];if(!source)throw Error('Original residential resource declaration required');
  return source.layers.flatMap(layer=>layer.ruleRegistrations['08080d58']??[]).map(key=>{
   if(!Array.isArray(key)||key.length!==3||!key.every(word))throw Error('Original residential periodic rule Key required');
   const index=this.registry.ruleIndex(key[0]);if(!signed(index)||index<0)throw Error('Residential periodic rule is absent from actual shared registry');return index;
  });
 }
 makeView(lotId,ref,definitionIndex,saved=null){
  const {lot,record,root}=this.source(lotId,ref),definition=this.sharedSinks.definitions[definitionIndex],profile=this.construction.assets[record.asset];
  if(definition?.asset!==record.asset||!Array.isArray(definition.deliveryBindings)||definition.deliveryBindings.length!==profile.totalBindingCount)throw Error('Original registered residential definition and complete bindings required');
  frame(this.frameForLot(lot,record));
  const initial=this.periodicInstances(record.asset),instances=saved?.ruleInstances??initial;
  if(!Array.isArray(instances)||instances.length<initial.length||instances.some((value,i)=>!signed(value)||value<0||i<initial.length&&value!==initial[i]))throw Error('Original ordered residential rule-instance registry required');
  const metadata={binChanges:saved?.binChanges??0,boundTransaction:saved?.boundTransaction??-1,ruleInstances:[...instances]};
  if(!word(metadata.binChanges)||!signed(metadata.boundTransaction)||metadata.boundTransaction< -1)throw Error('Original residential resource revision and bound transaction required');
  const bins=[...root.local.bins].map(([id])=>{
   const index=this.registry.resourceIndex(id);if(!signed(index)||index<0||index>32767)throw Error('Residential resource is absent from actual shared registry');
   const current=()=>{const bin=root.local.bins.get(id);if(!bin)throw Error('Original residential resource bin was removed');return bin;};
   return {resourceIndex:index,get amount(){return current().amount;},set amount(value){current().amount=value;},get capacity(){return current().capacity;},set capacity(value){current().capacity=value;}};
  });
  const owner=this,unit={definitionIndex,definitionId:definitionIndex,entryIdentity:parseInt(this.creation.assets[record.asset].unit,16),binEntries:bins,connectedIndices:[],
   deliveryRules:definition.deliveryBindings.map(()=>({targetIndex:-1,instanceIndex:-1})),
   get instance2ac(){return root.runtime.propertySelector;},get activeByte(){return profile.initialActiveByte;},get inactiveByte(){return profile.initialInactiveByte;},
   get controlWords(){return [Number(root.localFlags&0xffffffffn),Number(root.localFlags>>32n)];},get flags204(){return Number(root.localFlags>>32n);},
   get binChanges(){return metadata.binChanges;},set binChanges(value){if(!word(value))throw Error('Original residential resource revision required');metadata.binChanges=value;},
   get boundTransaction(){return metadata.boundTransaction;},set boundTransaction(value){if(!signed(value)||value< -1)throw Error('Original residential bound transaction required');metadata.boundTransaction=value;},
   get ruleInstances(){return metadata.ruleInstances;},
   get frame(){return frame(owner.frameForLot(lot,record));},
  };
  return {lotId,lot,record,root,reference:{...ref},unit};
 }
 isCurrent(record,slot){
  const view=this.views.get(slot);return !!view&&view.record===record&&this.city.nativeUnits.lots.get(view.lotId)===record&&same(record.root.runtime?.reference,view.reference)&&this.city.nativeUnits.pool.resolve(view.reference)===slot;
 }
 current(slot){const view=this.views.get(slot);if(!view||!this.isCurrent(view.record,slot)||this.core.units[slot]!==view.unit)throw Error('Current registered residential core Unit required');return view;}
 registerReceivers(view){
  if(!this.world)return;
  const sinkIndex=this.registry.sinkIndex(0x9654c8ab),definition=this.sharedSinks.definitions[view.unit.definitionIndex];
  for(let index=0;index<definition.deliveryBindings.length;index++)if(definition.deliveryBindings[index].sinkIndex===sinkIndex){
   const target=view.unit.deliveryRules[index].targetIndex;if(!signed(target)||target<0)throw Error('Actual registered residential Signal target required');this.world.registerSignalReceiver(view.reference,target);
  }
 }
 bindWorld(world){if(typeof world?.registerSignalReceiver!=='function'||this.world&&this.world!==world)throw Error('Actual shared residential Signal world required');if(this.world===world)return this;this.world=world;for(const view of this.views.values())this.registerReceivers(view);return this;}
 register(lotId,ref,world){
  if(world)this.bindWorld(world);const {record}=this.source(lotId,ref),definitionIndex=this.sharedSinks.definition(record.asset);
  if(this.views.has(ref.slot))throw Error('Residential core Unit slot already has an owner');
  const view=this.makeView(lotId,ref,definitionIndex);this.views.set(ref.slot,view);
  const result=this.sharedSinks.registerExternal(record,ref.slot,view.unit,{kind:'lot',lotId,nodeId:0},()=>this.isCurrent(record,ref.slot));this.registerReceivers(view);return result;
 }
 bindSaved(saved){
  const owner=saved?.owner;if(owner?.kind!=='lot'||owner.nodeId!==0||!signed(owner.lotId)||owner.lotId<0)throw Error('Saved original residential core ownership required');
  const ref=reference({slot:saved.slot,stamp:saved.stamp});if(this.views.has(ref.slot))throw Error('Saved residential Unit slot already has an owner');
  const view=this.makeView(owner.lotId,ref,saved.definitionIndex,saved);this.views.set(ref.slot,view);return view.unit;
 }
 restoreBinding(saved){const unit=this.bindSaved(saved),view=this.views.get(saved.slot);return {record:view.record,unit,isCurrent:()=>this.isCurrent(view.record,saved.slot)};}
 snapshotUnit(slot){const {unit}=this.current(slot);return {boundTransaction:unit.boundTransaction,ruleInstances:[...unit.ruleInstances]};}
 refresh(lotId,includeLimit=false){const record=this.city.nativeUnits.lots.get(lotId),slot=record?.root.runtime?.reference.slot;if(!signed(slot))throw Error('Actual residential core reference required');this.current(slot);return nativeRefreshCoreUnitSinks(this.core,slot,includeLimit,this.sharedSinks.providers);}
 unitForReference(ref){if(!ref||this.city.nativeUnits.pool.resolve(ref)!==ref.slot)return null;const view=this.views.get(ref.slot);return view&&same(view.reference,ref)&&this.isCurrent(view.record,ref.slot)&&this.core.units[ref.slot]===view.unit?view.unit:null;}
}
