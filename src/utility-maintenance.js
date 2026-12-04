import {ResourceBins} from './bin-rules.js';
import {initializeResourceBins} from './resource-init.js';
import {runUnitRuleChain} from './unit-rules.js';
const cache=new WeakMap();
// Six immutable source projections (three units × open/closed), not a second
// global economy. Native rules run once per projection, never per frame/tick.
export function projectUtilityMaintenance(controls,economy,asset,open){
 const program=controls?.maintenance,definition=program?.units?.[asset];
 if(!definition||program.sourceSha256!==economy?.source?.sha256||typeof open!=='boolean')throw Error('Missing matching original utility maintenance program');
 let byEconomy=cache.get(controls);if(!byEconomy){byEconomy=new WeakMap();cache.set(controls,byEconomy);}
 let states=byEconomy.get(economy);if(!states){states=new Map();byEconomy.set(economy,states);}
 const key=asset+':'+open;if(states.has(key))return states.get(key);
 if(!definition.keyProperties['0ad65f07'])throw Error('Missing original utility maintenance category');
 const local=initializeResourceBins(definition.definition).bins,global=new ResourceBins(program.declarations.map(row=>[row.resource,row.amount,row.capacity]));
 const events=[];
 const context={emitEvent:(event,metadata)=>events.push({event,metadata}),local,global,localFlags:1n<<BigInt(controls.flags.OpenForBusiness),floatProperties:definition.floatProperties,completeFloatProperties:true,keyProperties:definition.keyProperties,completeKeyProperties:true};
 const rules={...economy.adjustmentRules,...program.rules},trace=[];
 for(const root of program.creationRoots)trace.push(...runUnitRuleChain(rules,root,context,{maxSteps:8}).trace);
 context.localFlags=0n;for(const root of program.playerRoots)trace.push(...runUnitRuleChain(rules,root,context,{maxSteps:8}).trace);
 if(open){context.localFlags=1n<<BigInt(controls.flags.OpenForBusiness);for(const root of program.playerRoots)trace.push(...runUnitRuleChain(rules,root,context,{maxSteps:8}).trace);}
 const amount=local.get(program.resource)?.amount;if(!Number.isInteger(amount)||amount<0||amount!==(open?definition.floatProperties['09ae19d7']:0))throw Error('Invalid native maintenance projection');
 const result=Object.freeze({amount,trace,events,globals:[...global.bins].map(([resource,value])=>({resource,...value}))});states.set(key,result);return result;
}
export function utilityMaintenanceTotal(controls,economy,asset,state){
 const units=controls?.assets?.[asset]?.units;if(!units)throw Error('Missing original utility assembly');
 return units.reduce((sum,id,index)=>sum+projectUtilityMaintenance(controls,economy,id,state?.units[index]?.open??true).amount,0);
}
