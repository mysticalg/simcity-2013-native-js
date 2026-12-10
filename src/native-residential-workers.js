import {nativeResidentialConstructionContext} from './native-residential-construction.js';
import {runUnitRule,NativeRuleChainError} from './unit-rules.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';
import {runWorkerDeparture} from './worker-departures.js';
import {runWorkerPedestrianDeparture} from './worker-pedestrian-departures.js';
const id=value=>typeof value==='string'&&/^[0-9a-f]{8}$/.test(value),word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const car=new Set(['751b1a2c','751b1a2d','751b1a2e']),pedestrian=new Set(['978b279d','978b279e','978b279f']);

//Actual attached07A49947 worker-selection closure. The original local/global
//controls and bins choose a walker or its car fallback. No presentation actor
//can be created merely by reaching this method or by an empty house existing.
export function nativeRunResidentialWorkers(city,lotId,creation,construction,workers,root,services,{maxSteps=256}={}){
 const asset=city.nativeUnits?.lots.get(lotId)?.asset;
 if(workers?.format!==1||workers.role!=='original-residential-worker-programs'||!workers.assets?.[asset]?.periodic.some(row=>row.rule===root)||!id(root)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>4096)throw Error('Actual attached residential worker root required');
 const binding=nativeResidentialConstructionContext(city,lotId,creation,construction,services),trace=[];let next=root;
 while(next!=='00000000'){
  try{
   if(trace.length>=maxSteps)throw Error('Original residential worker continuation bound reached');
   const rule=workers.rules[next];if(rule?.id!==next||rule.raw?.length!==36||rule.raw[0]!==parseInt(next,16))throw Error('Original residential worker continuation required');
   for(const[branch,offset]of[['onSuccessRule',18],['onFailRule',22]])if(!id(rule[branch])||rule[branch]!==rule.raw[offset+1].toString(16).padStart(8,'0')||rule[branch]!=='00000000'&&rule.raw[offset]!==1)throw Error('Original worker continuation count unsupported');
   const context=binding.context;let result;
   if(!nativeUnitRuleControlEligible(rule,{localFlags:context.localFlags,globalFlags:city.nativeGlobals.controlWords})){
    const events=prepareUnitEvents(rule,false,0,context);emitUnitEvents(events,rule,false,0,context);result={ok:false,count:0,applied:0,reason:'native-controls',changes:[],events,nextRule:rule.onFailRule};
   }else if(car.has(next)||pedestrian.has(next)){
    if(typeof services.workerDeparture!=='function')throw Error('Original registered residential worker departure owner is not bound');
    const actual=services.workerDeparture(rule,binding);
    if(!actual||typeof actual.canReach!=='function'||!word(actual.sourceStamp)||typeof actual.afterDeparture!=='function')throw Error('Actual residential worker source, registry, reachability and transaction synchronization required');
    result=(pedestrian.has(next)?runWorkerPedestrianDeparture:runWorkerDeparture)(rule,context,actual);
    actual.afterDeparture(result);
   }else result=runUnitRule(rule,context);
   trace.push({id:next,...result});if(!id(result.nextRule))throw Error('Original worker continuation result required');next=result.nextRule;
   if(!binding.current())return{ok:false,reason:'unit-reference',trace};
  }catch(cause){throw new NativeRuleChainError(next,trace,cause);}
 }
 return{ok:true,trace};
}
