import {ResourceBins,countBinRule} from './bin-rules.js';
import {runUnitRuleChain,countUnitRule,specializeUnitRule} from './unit-rules.js';
import {dispatchNativeCreationEvents} from './native-unit-event-dispatch.js';
import {resolveNativeUnitPropertyView} from './unit-property-views.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const validRef=ref=>ref&&Number.isInteger(ref.slot)&&ref.slot>=0&&ref.slot<=0x7fffffff&&word(ref.stamp);
const cloneBins=bins=>new ResourceBins([...bins.bins].map(([id,bin])=>[id,bin.amount,bin.capacity]),{allowOverCapacity:true});
const flags=profile=>BigInt(profile.initialFlagsWords[0])|(BigInt(profile.initialFlagsWords[1])<<32n);
const key=(instance,group)=>group.toString(16).padStart(8,'0')+':'+instance.toString(16).padStart(8,'0');

export function nativeResidentialRuleContext(city,lotId,definition,services={}){
 const record=city.nativeUnits?.lots.get(lotId),lot=city.lots?.find(lot=>lot.id===lotId),profile=definition.assets?.[record?.asset],root=record?.root,runtime=root?.runtime;
 const currentStamp=services.currentStamp??city.nativeUnits?.pool?.stamp574.bind(city.nativeUnits.pool);
 if(!lot||!profile||!runtime||!validRef(runtime.reference)||!word(runtime.propertySelector)||!city.nativeGlobals?.bins||!city.nativeMaps?.fields||typeof currentStamp!=='function')throw Error('Actual owned residential unit, globals, maps and reference owner required');
 const base=definition.graphicsPropertySets[profile.graphicsBase];if(!base)throw Error('Missing original residential graphics property base');
 const lookup=(instance,group)=>definition.graphicsPropertySets[key(instance,group)]??null;
 const owner={base,alternateGroup:0,lookup,current:resolveNativeUnitPropertyView(base,0,runtime.propertySelector,lookup)};
 Object.defineProperty(owner,'selector',{get:()=>runtime.propertySelector,set:value=>{if(!word(value))throw Error('Invalid native graphics-state selector');runtime.propertySelector=value;}});
 const stateRules=city.nativeUnits.resources.assets[record.asset].layers.flatMap(layer=>layer.ruleRegistrations['08327d52']??[]);
 const context={...profile,completeFloatProperties:true,completeKeyProperties:true,completeIntProperties:true,local:root.local,global:city.nativeGlobals.bins,boundTransaction:null,unitPropertyView:owner,unitMaps:{fields:city.nativeMaps.fields,regions:city.nativeMaps.regions(record.asset,[lot.x,lot.y])},unitSoundAliases:services.unitSoundAliases,dispatchSoundEvent:services.dispatchSoundEvent,dispatchAlertEvent:services.dispatchAlertEvent,dispatchLifecycleEvent:services.dispatchLifecycleEvent};
 Object.defineProperty(context,'localFlags',{get:()=>root.localFlags,set:value=>{if(typeof value!=='bigint'||value<0n||value>0xffffffffffffffffn)throw Error('Invalid owned native unit flags');root.localFlags=value;}});
 context.emitEvent=(event,meta)=>{if(typeof services.emitEvent!=='function')throw Error('Original Unit event output receiver required');services.emitEvent(event,meta);};
 context.onMapChanged=(resource,region,field)=>{
  const old=city.nativeUnits.observerBusy;city.nativeUnits.observerBusy=true;
  try{for(const observer of services.mapObservers??[])observer(resource,region,field,root);}finally{city.nativeUnits.observerBusy=old;}
 };
 context.onPropertyViewChanged=(properties,selector)=>{
  const old=city.nativeUnits.observerBusy;city.nativeUnits.observerBusy=true;
  try{
   for(const observer of services.beforeProperties??[])observer(root,3);
   owner.current=resolveNativeUnitPropertyView(base,0,selector,lookup);
   for(const observer of services.afterProperties??[])observer(root,3);
   for(const observer of services.propertiesChanged??[])observer(root,3);
  }finally{city.nativeUnits.observerBusy=old;}
  if(stateRules.length)city.nativeUnits.enqueueEvent(runtime.reference,10);
 };
 const current=()=>city.nativeUnits.lots.get(lotId)===record&&currentStamp(runtime.reference.slot)===runtime.reference.stamp;
 return {context,record,root,profile,current};
}

function dispatch(city,lotId,definition,services){
 const binding=nativeResidentialRuleContext(city,lotId,definition,services),programs=[];
 const result=dispatchNativeCreationEvents(binding.profile,{unitId:binding.root.runtime.reference.slot,boundTransaction:null,readStamp:()=>services.currentStamp(binding.root.runtime.reference.slot),runRule:root=>{
  const program=runUnitRuleChain(definition.rules,root,binding.context);programs.push({root,trace:program.trace});return binding.current();
 }});
 return {...result,programs};
}

// Initialized-Unit eligibility query (00620a60), separate from postallocation
//005e6540 execution. This query itself does not allocate or seed a Unit.
export function nativeResidentialPlacementEligibility(city,lotId,definition,services){
 const {profile,context}=nativeResidentialRuleContext(city,lotId,definition,services);
 for(const row of profile.canCreateRegistrations){const result=countUnitRule(definition.rules[row.rule],context);if(!result.count)return{ok:false,rule:row.rule,...result};}
 return{ok:true};
}

//005ea910 has already allocated, filled declarations and incremented both
// stamp arrays before querying slot0 through00620a60. This adapter supplies
// exactly that initial state on a view, without firing any creation program.
export function nativeFreshResidenceEligibility(city,lotId,definition,services){
 const record=city.nativeUnits?.lots.get(lotId),profile=definition.assets?.[record?.asset],root=record?.root;
 if(!profile||root.runtime!==undefined||root.localFlags!==undefined||!validRef(services?.reference)||!word(services.creationTick))throw Error('Initialized fresh residential declaration and setup reference required');
 const previewRoot={...root,localFlags:flags(profile),runtime:{format:1,reference:{...services.reference},creationTick:services.creationTick,phase:'creating',propertySelector:0}},previewRecord={...record,root:previewRoot},previewUnits=Object.assign(Object.create(Object.getPrototypeOf(city.nativeUnits)),city.nativeUnits,{lots:new Map(city.nativeUnits.lots)});previewUnits.lots.set(lotId,previewRecord);
 return nativeResidentialPlacementEligibility({...city,nativeUnits:previewUnits},lotId,definition,services);
}

//005d4bd0 core+6c checks only the entry's slot0 GLOBAL operands before
// allocating a Unit. Its requested count is max(1, original minApply).
export function nativeResidentialDefinitionEligibility(city,lotId,definition){
 const record=city.nativeUnits?.lots.get(lotId),profile=definition.assets?.[record?.asset];if(!profile||!city.nativeGlobals?.bins)throw Error('Original residential definition and owned globals required');
 const context={...profile,completeFloatProperties:true,completeKeyProperties:true,completeIntProperties:true,local:record.root.local,global:city.nativeGlobals.bins,boundTransaction:null};
 for(const row of profile.canCreateRegistrations){const source=definition.rules[row.rule];if(!source)throw Error('Missing original definition eligibility rule');const rule=specializeUnitRule(source,context);if(!rule.scopes.global.length)continue;const result=countBinRule({operations:rule.scopes.global,minApply:0,maxApply:0},context.global);if(result.count<Math.max(1,rule.minApply))return{ok:false,rule:rule.id,...result};}
 return{ok:true};
}

//005ea910 ordinary setup: definition-global gate, fresh allocation/FillProps
// stamps, then initialized slot0 eligibility. The alternate08635e16 branch
// and actual rejected-Unit reset remain explicit original owners.
export function placeFreshNativeResidence(city,lotId,definition,construction,services){
 const owner=city.nativeUnits,record=owner?.lots.get(lotId),profile=construction?.assets?.[record?.asset],pool=owner?.pool;
 if(services?.fresh!==true||!pool||record?.nodes.length!==1||record.root.runtime!==undefined||record.root.localFlags!==undefined||!profile||!Object.hasOwn(profile,'alternativeCreationProperty')||typeof services.resetRejectedUnit!=='function'||!word(services.creationTick))throw Error('Original ordinary residential setup/cleanup owners required');
 if(owner.observerBusy)return{ok:false,result:-1};
 const global=nativeResidentialDefinitionEligibility(city,lotId,definition);if(!global.ok)return{ok:false,result:-1,eligibility:global};
 if(profile.alternativeCreationProperty!==null)throw Error('Original alternate residential creation branch is not bound');
 const before=pool.snapshot(),slot=pool.allocate(),reference=pool.finishSetup(slot),supplied={...services,reference,currentStamp:slot=>pool.stamp574(slot)};
 try{
  const eligibility=nativeFreshResidenceEligibility(city,lotId,definition,supplied);
  if(!eligibility.ok){pool.release(slot,()=>services.resetRejectedUnit(reference,record));return{ok:false,result:-3,eligibility};}
  return createFreshNativeResidence(city,lotId,definition,supplied);
 }catch(error){if(record.root.runtime===undefined){pool.stamps574=before.stamps574;pool.stamps584=before.stamps584;pool.free=before.free;}throw error;}
}

// Initialize exactly one actual freshly allocated browser Unit through the
// original postallocation slot0/slot1 owner. A full dry run validates every
// original rule/branch on copies before live bins/maps/flags are touched.
// Source constructor61fa20 supplies zero graphics selector; profile supplies
// original initial flags. Supplied refs and current core tick remain external.
export function createFreshNativeResidence(city,lotId,definition,services){
 const record=city.nativeUnits?.lots.get(lotId),profile=definition.assets?.[record?.asset],root=record?.root;
 if(services?.fresh!==true||!profile||root.runtime!==undefined||root.localFlags!==undefined||!validRef(services.reference)||!word(services.creationTick)||typeof services.currentStamp!=='function'||services.currentStamp(services.reference.slot)!==services.reference.stamp)throw Error('Explicit fresh native residence, current reference and core creation tick required');
 if(city.nativeUnits.observerBusy)return{ok:false,result:-1,slots:[]};
 if(!city.nativeGlobals?.bins||!city.nativeMaps?.fields)throw Error('Owned current native global and map state required');
 if(services.beforeCreation!==undefined&&typeof services.beforeCreation!=='function')throw Error('Original native creation observer required');
 for(const field of ['mapObservers','beforeProperties','afterProperties','propertiesChanged'])if(services[field]!==undefined&&(!Array.isArray(services[field])||services[field].some(fn=>typeof fn!=='function')))throw Error('Original native observer interface required');
 const runtime={format:1,reference:{...services.reference},creationTick:services.creationTick,phase:'creating',propertySelector:0};
 const previewRoot={...root,local:cloneBins(root.local),localFlags:flags(profile),runtime:structuredClone(runtime)},previewRecord={...record,root:previewRoot};
 const previewUnits=Object.assign(Object.create(Object.getPrototypeOf(city.nativeUnits)),city.nativeUnits,{lots:new Map(city.nativeUnits.lots),events:[],observerBusy:false});previewUnits.lots.set(lotId,previewRecord);
 const previewMaps={fields:new Map([...city.nativeMaps.fields].map(([id,field])=>[id,{...field,values:new Int32Array(field.values)}])),regions:city.nativeMaps.regions.bind(city.nativeMaps)};
 const previewCity={lots:city.lots,nativeUnits:previewUnits,nativeGlobals:{bins:cloneBins(city.nativeGlobals.bins)},nativeMaps:previewMaps};
 const previewServices={...services,emitEvent:()=>{},dispatchSoundEvent:services.dispatchSoundEvent===undefined?undefined:()=>{},dispatchAlertEvent:services.dispatchAlertEvent===undefined?undefined:()=>{},dispatchLifecycleEvent:services.dispatchLifecycleEvent===undefined?undefined:()=>{},mapObservers:[],beforeProperties:[],afterProperties:[],propertiesChanged:[]};
 const preview=dispatch(previewCity,lotId,definition,previewServices);if(!preview.ok)return preview;
 root.runtime=runtime;root.localFlags=flags(profile);
 if(services.beforeCreation)services.beforeCreation(root,runtime);
 const result=dispatch(city,lotId,definition,services);if(result.ok)runtime.phase='created';return result;
}

// Fresh production placement adapter around005ea3a0 and005e66e0's
// postFillProps stamp increments. Legacy trees never gain guessed references.
// Child Unit setup/event ownership must be bound before multi-node homes can
// use this adapter; rejecting them does not skip their original OnCreate rules.
export function allocateFreshNativeResidence(city,lotId,definition,services){
 const owner=city.nativeUnits,record=owner?.lots.get(lotId),pool=owner?.pool,root=record?.root;
 if(services?.fresh!==true||!pool||record?.nodes.length!==1||root.runtime!==undefined||root.localFlags!==undefined)throw Error('Fresh single-node native residence and owned Unit pool required');
 if(owner.observerBusy)return{ok:false,result:-1,slots:[]};
 const before=pool.snapshot(),slot=pool.allocate(),reference=pool.finishSetup(slot);
 try{const result=createFreshNativeResidence(city,lotId,definition,{...services,reference,currentStamp:slot=>pool.stamp574(slot)});if(!result.ok&&root.runtime===undefined){pool.stamps574=before.stamps574;pool.stamps584=before.stamps584;pool.free=before.free;}return result;}
 catch(error){
  // The creation runner validates unsupported rules on copies before live
  // writes. Roll back only an allocation that has not reached live dispatch.
  // An unexpected live observer error retains its creating state and ref.
  if(root.runtime===undefined){pool.stamps574=before.stamps574;pool.stamps584=before.stamps584;pool.free=before.free;}
  throw error;
 }
}
