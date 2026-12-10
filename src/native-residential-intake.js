import {nativeResidentialConstructionContext} from './native-residential-construction.js';
import {runUnitRule,NativeRuleChainError} from './unit-rules.js';
import {nativeResidentialIntakeAction,runResidentialConstructionRule} from './residential-construction-actions.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';
const id=value=>typeof value==='string'&&/^[0-9a-f]{8}$/.test(value);

//The attached move-in root is reached ONLY through the existing core delivery
//binding. Its actual337A4D2F/2C/2D from-bin program creates household/worker
//stock; no periodic age/grown or renderer population count invokes this owner.
export function nativeRunResidentialIntake(city,lotId,creation,construction,intake,root,services,{maxSteps=512}={}){
 const asset=city.nativeUnits?.lots.get(lotId)?.asset;
 if(intake?.format!==1||intake.role!=='residential-move-in-intake'||!intake.assets?.[asset]?.bindings.some(row=>row.rule===root)||!id(root)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>4096||typeof services?.boundTransaction!=='function')throw Error('Original attached resident-intake binding and transaction owner required');
 const binding=nativeResidentialConstructionContext(city,lotId,creation,construction,services),trace=[];let next=root;
 while(next!=='00000000'){
  try{
   if(trace.length>=maxSteps)throw Error('Original resident-intake continuation bound reached');
   const rule=intake.rules[next];if(rule?.id!==next||rule.raw?.length!==36||rule.raw[0]!==parseInt(next,16))throw Error('Original resident-intake continuation required');
   for(const[branch,offset]of[['onSuccessRule',18],['onFailRule',22]])if(!id(rule[branch])||rule[branch]!==rule.raw[offset+1].toString(16).padStart(8,'0')||rule[branch]!=='00000000'&&rule.raw[offset]!==1)throw Error('Original resident-intake continuation count unsupported');
   const context=Object.create(binding.context),transaction=services.boundTransaction();Object.defineProperty(context,'localFlags',{get:()=>binding.context.localFlags,set:value=>{binding.context.localFlags=value;}});context.boundTransaction=transaction;if(transaction!==null)context.agent=transaction.bins;
   let result;
   if(!nativeUnitRuleControlEligible(rule,{localFlags:context.localFlags,globalFlags:city.nativeGlobals.controlWords})){
    const events=prepareUnitEvents(rule,false,0,context);emitUnitEvents(events,rule,false,0,context);result={ok:false,count:0,applied:0,reason:'native-controls',changes:[],events,nextRule:rule.onFailRule};
   }else result=nativeResidentialIntakeAction(rule)?runResidentialConstructionRule(rule,context,services):runUnitRule(rule,context);
   trace.push({id:next,...result});if(!id(result.nextRule))throw Error('Original resident-intake continuation result required');next=result.nextRule;
   if(!binding.current())return{ok:false,reason:'unit-reference',trace};
  }catch(cause){throw new NativeRuleChainError(next,trace,cause);}
 }
 return{ok:true,trace};
}
