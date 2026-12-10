import {ResourceBins} from './bin-rules.js';
import {initializeResourceBins} from './resource-init.js';
import {runUnitRuleChain,countUnitRule} from './unit-rules.js';
import {dispatchNativeCreationEvents} from './native-unit-event-dispatch.js';
import {nativeUnitNormalizedPosition} from './native-hidden-unit-phase.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const clone=bins=>new ResourceBins([...bins.bins].map(([resource,row])=>[resource,row.amount,row.capacity]),{allowOverCapacity:true});
const supported=new Set(['unit-a9c0518d','unit-0bae5713']);
function profileFor(hidden,definition){
 const profile=hidden?.definitions?.assets?.[definition];
 if(!supported.has(definition)||!profile||profile.secondaryKeys?.length||!Object.hasOwn(profile,'alternativeCreationProperty')||profile.alternativeCreationProperty!==null||!Array.isArray(profile.eventRegistrations?.['0'])||!Array.isArray(profile.eventRegistrations?.['1']))throw Error('Original ordinary regional Unit declaration required');
 return profile;
}
function ruleContext(profile,root,global){
 const context={...profile,completeFloatProperties:true,completeKeyProperties:true,completeIntProperties:true,local:root.local,global,boundTransaction:null};
 Object.defineProperty(context,'localFlags',{get:()=>root.localFlags,set:value=>{root.localFlags=value;}});return context;
}
function creationProfile(profile){return{canCreateRegistrations:profile.eventRegistrations['0'],registrations:profile.eventRegistrations['1']};}
function dispatch(hidden,record,global){
 const profile=profileFor(hidden,record.definition),reference=record.root.runtime.reference,context=ruleContext(profile,record.root,global),programs=[];
 const result=dispatchNativeCreationEvents(creationProfile(profile),{unitId:reference.slot,boundTransaction:null,readStamp:()=>hidden.pool.stamp574(reference.slot),runRule:root=>{
  const program=runUnitRuleChain(hidden.definitions.rules,root,context);programs.push({root,trace:program.trace});return hidden.pool.resolve(reference)>=0;
 }});return{...result,programs};
}
function busyPhase(core,callbacks,record){const old=core.busy;core.busy=1;try{for(const callback of callbacks)callback(record,record.root.runtime.reference.slot);}finally{core.busy=old;}}

// Ordinary005EACA0 ->005EA910 ->005E6540 creation for the two actual
// regional birth targets. Restored markers never pass through this adapter.
// The shared hidden owner initializes original declarations/clocks/flags;
// this adapter performs setup lifetimes, UID assignment and slots0/1 in the
// original order. Spatial/handler/journal and observer/postplacement consumers
// are required actual owners, rather than silently omitted callbacks.
export function createFreshNativeRegionalUnit({city,hidden,core,definition,transform,initialNormalizedPosition,playArea,creationTick,owners}){
 const profile=profileFor(hidden,definition),global=city?.nativeGlobals?.bins,pool=hidden?.pool;
 if(!global||pool!==city?.nativeUnits?.pool||!word(creationTick)||core?.word17a0!==creationTick||!Number.isInteger(core.busy)||core.busy<0||core.busy>255||!Array.isArray(core.handlers)||!Array.isArray(initialNormalizedPosition)||initialNormalizedPosition.length!==2||!initialNormalizedPosition.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)))||!word(hidden.nextUid)||
    !owners||['journalCreated','registerHandlers','publishSpatial','afterPlacement'].some(name=>typeof owners[name]!=='function')||['beforeCreation','afterCreation'].some(name=>!Array.isArray(owners[name])||owners[name].some(callback=>typeof callback!=='function')))
  throw Error('Actual regional City/pool/core and original creation consumers required');
 if(core.busy)return{ok:false,result:-1,slots:[]};
 const normalizedAfterFill=playArea===undefined?null:nativeUnitNormalizedPosition(transform?.position,playArea);
 //These source profiles have no slot0 registration. Keep the declaration
 //check explicit so a future catalogue change cannot bypass original gates.
 if(profile.eventRegistrations['0'].length)throw Error('Regional definition eligibility owner is not bound');
 const resources=hidden.definitions.resourceDefinitions.assets[definition],local=initializeResourceBins(resources).bins,previewRoot={local,localFlags:BigInt(profile.initialFlagsWords[0])|(BigInt(profile.initialFlagsWords[1])<<32n)};
 const preview=ruleContext(profile,previewRoot,clone(global));
 for(const registration of profile.eventRegistrations['1'])runUnitRuleChain(hidden.definitions.rules,registration.rule,preview);
 hidden.initializeClocks(profile,creationTick,core.word17a0);
 const before=pool.snapshot(),slot=pool.allocate(),reference=pool.finishSetup(slot);let record;
 try{record=hidden.addFresh(definition,{reference,uid:0,creationTick,currentTick:core.word17a0,transform,normalizedPosition:initialNormalizedPosition,zoneIndex:-1,graphicsGroup:0,propertySelector:0,boundTransaction:-1});}
 catch(error){for(const name of ['stamps574','stamps584','free'])pool[name].splice(0,pool[name].length,...before[name]);throw error;}
 //00621D50 ends by invoking0061D560 after the copied source transform.
 //The reset pair is overwritten before any creation observer reads it.
 if(normalizedAfterFill!==null)record.normalizedPosition=normalizedAfterFill;
 //00620A60 would query slot0 here, before creation observers and UID. The
 //absence above is the actual supported-profile result, not a forced pass.
 const context=ruleContext(profile,record.root,global);
 for(const registration of profile.eventRegistrations['0'])if(!countUnitRule(hidden.definitions.rules[registration.rule],context).count)throw Error('Original regional Unit slot0 rejected after setup');
 busyPhase(core,owners.beforeCreation,record);
 owners.journalCreated(record,slot);
 record.uid=hidden.nextUid;hidden.nextUid=(hidden.nextUid+1)>>>0;
 if(core.handlers.length)owners.registerHandlers(record,slot);
 owners.publishSpatial(record,slot);
 busyPhase(core,owners.afterCreation,record);
 const result=dispatch(hidden,record,global);
 if(!result.ok)return{...result,record};
 owners.afterPlacement(record,slot,result);record.root.runtime.phase='created';
 return{...result,record};
}
