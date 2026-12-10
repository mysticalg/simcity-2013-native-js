import {NativeImmigrationWorld} from './native-immigration-world.js';
import {countUnitRule} from './unit-rules.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
const hex=value=>value.toString(16).padStart(8,'0');

// Delivery executes the SAME hidden Unit inventories and bound transaction
// used by its periodic owner. No copied/empty transaction or destination stock
// is supplied. Per-sink dynamic instances retain their own original caches.
export class NativeHiddenUnitDelivery{
 constructor({city,core,pool,registry,sharedSinks,phase,transport}){
  if(sharedSinks?.core!==core||sharedSinks.hidden!==city?.nativeHidden||phase?.hidden!==sharedSinks.hidden||typeof phase.beforeSuccessAction!=='function'||typeof phase.beforeFailureAction!=='function')throw Error('Actual hidden delivery Unit/core and phase owners required');
  Object.assign(this,{city,core,pool,registry,sharedSinks,phase});this.executing=null;
  this.world=new NativeImmigrationWorld({city,hidden:sharedSinks.hidden,definitions:sharedSinks.hidden.definitions,core,pool,owners:{
   ruleIndex:id=>registry.ruleIndex(parseInt(id,16)),entryIndex:id=>transport.entryIndex(id),
   canReach:(rule,context,record)=>transport.canReach(rule,context,record),
   afterRule:(record,rule,result)=>{
    const current=this.executing;if(!current||current.record!==record||record.ruleInstances[current.instance]!==rule.id)throw Error('Actual hidden delivery rule instance required');
    phase.markResourceChanges(record,result);
    if(result.ok)phase.beforeSuccessAction(record,rule,result.applied,current.instance);
    else phase.beforeFailureAction(record,rule,result.applied,current.instance);
    if(result.nextRule!=='00000000'){
     const next=record.countCache[current.instance][result.ok?1:2];
     if(!Number.isInteger(next)||next<0||record.ruleInstances[next]!==result.nextRule)throw Error('Actual hidden delivery continuation registration required');current.instance=next;
    }
   },
  }});
 }
 context(slot){
  const view=this.sharedSinks.current(slot);if(view.external)throw Error('Hidden delivery cannot replace an external lot owner');
  const context=this.world.context(slot);if(context.boundTransaction!==null)context.agent=context.boundTransaction.bins;return context;
 }
 eligible(slot,rule){const context=this.context(slot);return nativeUnitRuleControlEligible(rule,context)&&countUnitRule(rule,context).count>0;}
 execute(slot,instance){
  const view=this.sharedSinks.current(slot),record=view.record,index=view.unit.ruleInstances[instance],identity=this.registry.mapping.rules[index];
  if(view.external||!Number.isInteger(instance)||instance<0||!Number.isInteger(identity)||record.ruleInstances[instance]!==hex(identity)||this.executing!==null)throw Error('Actual current hidden delivery registration required');
  this.executing={record,instance};try{return this.world.runRule(slot,hex(identity));}finally{this.executing=null;}
 }
}
