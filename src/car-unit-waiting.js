import {nativeCarFindUnitPathBlocker,nativeCarRemoveUnitWait} from './car-unit-attachment.js';
import {nativeCarAttachToSource} from './car-source-attachment.js';
import {nativeLaneParameterAt} from './lane-distance.js';
import {nativeCarRetireOverBudget} from './car-budget-retirement.js';
import {nativeAdvanceCarCandidate} from './car-candidate-advance.js';
import {nativeInitializeCarSink} from './car-actor-initialization.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original unit waiting consumer required: '+key);return p[key](...args);};
const bool=value=>{if(typeof value!=='boolean')throw Error('Original unit waiting predicate required');return value;};

// Complete 00730810 control, including its unsigned trim budget, current
// vector rereads, candidate-sink recheck and single front-waiter admission.
// Retirement, candidate selection and actual source attachment are their
// registered native owners; the default blocker/attachment bodies are real.
export function nativeUpdateCarUnitWaiting(state,unitIndex,p){
 if(!(state?.sourceStates instanceof Map)||!word(state.waitingLimit2b4)||!word(state.waitingCount2bc)||!signed(unitIndex)||unitIndex<0)throw Error('Original unit waiting map/counters required');
 const source=state.sourceStates.get(unitIndex);if(!source||!Array.isArray(source.waiting)||source.waiting.length>100000||!source.waiting.every(id=>signed(id)&&id>=0)||!Array.isArray(source.pathRows))throw Error('Original existing unit waiting owner required');
 if(!source.waiting.length)return;
 const retire=id=>p.retireOverBudget!==undefined?bool(call(p,'retireOverBudget',id)):nativeCarRetireOverBudget(state,id,p);
 let remaining=source.waiting.length,cursor=0,frontStorage=source.waiting[0];
 while(remaining>state.waitingLimit2b4){
  const id=source.waiting[cursor];if(!signed(id)||id<0)throw Error('Original current waiting-vector storage required');
  if(retire(id)){frontStorage=source.waiting[0];source.waiting.splice(cursor,1);if(source.waiting.length)frontStorage=source.waiting[0];}
  else{
   const actor=call(p,'getOrCreateActor',id),unit=call(p,'unitForReference',actor?.sourceReference);
   if(unit!==null){const common=call(p,'getCommon',id),context=call(p,'contextForSink',common?.sinkIndex,true),path=call(p,'selectUnitWaitingPath',context,unit);if(!signed(path))throw Error('Original unit waiting route result required');if(path!==-1){const old=common.sinkIndex;if(p.advanceWaitingDestination!==undefined)call(p,'advanceWaitingDestination',actor,path,0,common);else nativeAdvanceCarCandidate(state,actor,path,0,common,p);if(old!==common.sinkIndex){if(p.initializeWaitingSink!==undefined)call(p,'initializeWaitingSink',actor,common,id);else nativeInitializeCarSink(actor,common,id,p);}}}
   cursor++;
  }
  remaining--;
 }
 // With a zero trim limit native still reads allocated front storage after
 // length becomes zero. Preserve its known retained word, not an invented ID.
 const id=source.waiting.length?source.waiting[0]:frontStorage,actor=call(p,'getOrCreateActor',id),encoded=actor?.sourceWaitPath9c;
 if(!Number.isInteger(encoded)||encoded< -32768||encoded>32767)throw Error('Original source waiting path word required');
 const path=encoded>>1,direction=encoded&1,unit=call(p,'unitForReference',actor.sourceReference);
 const attach=()=>{if(p.attachWaitingSource!==undefined)return call(p,'attachWaitingSource',id,unitIndex,actor.target44,direction);const common=call(p,'getCommon',id);return nativeCarAttachToSource(common,id,unitIndex,actor.target44,direction,true,true,p);};
 let lost=unit===null;
 if(!lost){
  if(path===-1)attach();
  else{
   if(!word(unit.definitionId)||!word(unit.instance2ac))throw Error('Original waiting unit definition/instance required');actor.sourceDefinition48=unit.definitionId;actor.sourceInstance54=unit.instance2ac;
   const scene=call(p,'resolveUnitScene',actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);
   if(scene===null)lost=true;
   else if(path>=scene.pathSamples?.length)attach();
   else{
    if(path<0)throw Error('Original waiting private path index required');const samples=scene.pathSamples[path],parameter=nativeLaneParameterAt(samples,actor.field16c,direction).parameter,lane=actor.laneBytes?.[2]<<24>>24,queue=source.pathRows[path]?.queues?.[direction];
    const blocker=p.waitingPathBlocker!==undefined?call(p,'waitingPathBlocker',queue,samples,id,lane,direction,1,parameter):nativeCarFindUnitPathBlocker(queue,samples,id,lane,direction,1,parameter,p);
    if(blocker===null)attach();
   }
  }
 }
 if(lost){if(!retire(id))call(p,'requestRemoval',id);if(p.removeWaitingSource!==undefined)call(p,'removeWaitingSource',source,actor,id);else nativeCarRemoveUnitWait(source,actor,id);}
 state.waitingCount2bc=(state.waitingCount2bc+source.waiting.length)>>>0;
}
