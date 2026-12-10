import {ResourceBins,countBinRule} from './bin-rules.js';
import {nativeResidentialConstructionContext} from './native-residential-construction.js';
import {runUnitRule,NativeRuleChainError} from './unit-rules.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,id=n=>typeof n==='string'&&/^[0-9a-f]{8}$/.test(n);
const cloneBins=bins=>new ResourceBins([...bins.bins].map(([key,row])=>[key,row.amount,row.capacity]),{allowOverCapacity:true});

//6201E0's local resource gate precedes the combined create/load/send action.
//36 complete original calls cover the shipped twelve removal departures
//with empty consuming local bins and varied explicit prototype capacities.
export function nativeResidentialRetirementLocalFailure(rule,context){
 if(![0x02810000,0x02800000,0x00800000].includes(rule?.raw?.[1])||rule.raw[12]||rule.raw[17]||rule.propertyOperations?.length||!Array.isArray(rule.scopes?.local)||!rule.scopes.local.some(row=>row.input>0))return false;
 if(typeof context?.local?.get!=='function')throw Error('Actual consuming residential removal inventory required');
 return countBinRule({operations:rule.scopes.local,minApply:0,maxApply:0,fromBinCount:0},context.local).count===0;
}

//Original005DF240 slot5 roots and immediate continuation stack. Source early
//controls run before an unsupported positive action is inspected. Evacuation,
//agent birth and bound actions need their actual action owner when reached.
export function nativeRunResidentialRetirement(city,lotId,creation,construction,retirement,services){
 const record=city.nativeUnits?.lots.get(lotId),profile=retirement?.assets?.[record?.asset];
 if(retirement?.format!==1||retirement.eventSlot!==5||!Array.isArray(profile?.registrations))throw Error('Original residential slot5 registrations required');
 const binding=nativeResidentialConstructionContext(city,lotId,creation,construction,services),programs=[];
 for(const registration of profile.registrations){
  let next=registration.rule;const trace=[];
  while(next!=='00000000'){
   try{
    if(trace.length>=1024)throw Error('Original residential removal continuation bound reached');
    const rule=retirement.rules[next];if(rule?.id!==next||rule.raw?.length!==36||rule.raw[0]!==parseInt(next,16))throw Error('Original residential removal rule required');
    for(const[branch,offset]of[['onSuccessRule',18],['onFailRule',22]])if(!id(rule[branch])||rule[branch]!==rule.raw[offset+1].toString(16).padStart(8,'0')||(rule[branch]!=='00000000'&&rule.raw[offset]!==1))throw Error('Original removal continuation count unsupported');
    let result;const context=binding.context;
    if(!nativeUnitRuleControlEligible(rule,{localFlags:context.localFlags,globalFlags:city.nativeGlobals.controlWords})||nativeResidentialRetirementLocalFailure(rule,context)){const events=prepareUnitEvents(rule,false,0,context);emitUnitEvents(events,rule,false,0,context);result={ok:false,count:0,applied:0,reason:'native-eligibility',changes:[],events,nextRule:rule.onFailRule};}
    else result=runUnitRule(rule,context);
    trace.push({id:next,...result});next=result.nextRule;if(!id(next))throw Error('Original removal rule continuation required');if(!binding.current())return{ok:false,reason:'unit-reference',programs:[...programs,{root:registration.rule,trace}]};
   }catch(cause){throw new NativeRuleChainError(next,trace,cause);}
  }
  programs.push({root:registration.rule,trace});
 }
 return{ok:true,programs};
}

//Validate the complete selected removal event on private copies before a
//browser bulldoze may release any actual Unit, target, map or global resource.
export function nativePreflightResidentialRetirement(city,lotId,creation,construction,retirement,services){
 const record=city.nativeUnits?.lots.get(lotId),root=record?.root;if(!record||record.nodes.length!==1||!word(root.runtime?.reference?.stamp)||root.localFlags===undefined)throw Error('Actual single-node home lifetime required for removal preflight');
 const previewRoot={...root,local:cloneBins(root.local),runtime:structuredClone(root.runtime)},previewRecord={...record,root:previewRoot,nodes:[previewRoot]},units=Object.assign(Object.create(Object.getPrototypeOf(city.nativeUnits)),city.nativeUnits,{lots:new Map(city.nativeUnits.lots),events:[],observerBusy:false});units.lots.set(lotId,previewRecord);
 const preview={...city,lots:city.lots,nativeUnits:units,nativeGlobals:{...city.nativeGlobals,bins:cloneBins(city.nativeGlobals.bins),controlWords:[...city.nativeGlobals.controlWords]},nativeMaps:{fields:new Map([...city.nativeMaps.fields].map(([identity,field])=>[identity,{...field,values:new Int32Array(field.values)}])),regions:city.nativeMaps.regions.bind(city.nativeMaps)}};
 return nativeRunResidentialRetirement(preview,lotId,creation,construction,retirement,{...services,emitEvent(){},dispatchSoundEvent:services.dispatchSoundEvent===undefined?undefined:()=>{},dispatchAlertEvent:services.dispatchAlertEvent===undefined?undefined:()=>{},mapObservers:[],beforeProperties:[],afterProperties:[],propertiesChanged:[]});
}
