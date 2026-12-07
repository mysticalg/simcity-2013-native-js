import {nativeResidentialRuleContext} from './native-residential-lifecycle.js';
import {runUnitRule,NativeRuleChainError} from './unit-rules.js';
import {countResidentialConstructionRule,runResidentialConstructionRule} from './residential-construction-actions.js';
const identity=n=>typeof n==='string'&&/^[0-9a-f]{8}$/.test(n);
const action=rule=>[0x00800001,0x01000000,0x03000000].includes(rule?.raw?.[1]);

// The construction property view shares the same owned Unit selector but
// includes the original completed-state graphics sets from its own receipt.
export function nativeResidentialConstructionContext(city,lotId,creation,construction,services){
 const asset=city.nativeUnits?.lots.get(lotId)?.asset;
 if(construction?.format!==1||!construction.assets?.[asset])throw Error('Original residential construction profile required');
 return nativeResidentialRuleContext(city,lotId,{...creation,graphicsPropertySets:{...creation.graphicsPropertySets,...construction.graphicsPropertySets}},services);
}

// Full immediate constructor/delivery continuation chain over actual owned
// City inventories. Native periodic and Signal/core delivery owners invoke a
// root; browser age/grown never does. Each step rereads the actual bound txn.
export function runNativeResidentialConstruction(city,lotId,creation,construction,root,services,{maxSteps=64}={}){
 if(!identity(root)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>4096||typeof services?.boundTransaction!=='function')throw Error('Original construction root, binding and execution bound required');
 const binding=nativeResidentialConstructionContext(city,lotId,creation,construction,services),trace=[];let next=root;
 while(next!=='00000000'){
  try{
   if(trace.length>=maxSteps)throw Error('Native construction continuation bound reached');
   const rule=construction.rules[next];if(rule?.id!==next||rule.raw?.[0]!==parseInt(next,16))throw Error('Missing original construction continuation');
   for(const[branch,slot]of[['onSuccessRule',18],['onFailRule',22]])if(!identity(rule[branch])||rule[branch]!==rule.raw[slot+1].toString(16).padStart(8,'0')||(rule[branch]!=='00000000'&&rule.raw[slot]!==1))throw Error('Unsupported original construction continuation count');
   const context=Object.create(binding.context),transaction=services.boundTransaction();Object.defineProperty(context,'localFlags',{get:()=>binding.context.localFlags,set:value=>{binding.context.localFlags=value;}});context.boundTransaction=transaction;
   if(transaction!==null)context.agent=transaction.bins;
   const result=action(rule)?runResidentialConstructionRule(rule,context,services):runUnitRule(rule,context);trace.push({id:next,...result});
   if(!identity(result.nextRule))throw Error('Original construction program yielded no continuation');next=result.nextRule;
   if(!binding.current())return{ok:false,reason:'unit-reference',trace};
  }catch(cause){throw new NativeRuleChainError(next,trace,cause);}
 }
 return{ok:true,trace};
}

export function nativeResidentialConstructionEligibility(city,lotId,creation,construction,root,services){
 const rule=construction.rules?.[root];if(!action(rule))throw Error('Original actionful construction root required');
 const binding=nativeResidentialConstructionContext(city,lotId,creation,construction,services);return countResidentialConstructionRule(rule,binding.context,services);
}
