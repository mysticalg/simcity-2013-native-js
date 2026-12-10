import{pedestrianActorSourceReference}from'./pedestrian-runtime.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,name,...args)=>{if(typeof p?.[name]!=='function')throw Error('Original pedestrian queue removal owner required: '+name);return p[name](...args);};
//Complete83C4D0 for the actual walker vtableD26DB4, whose+14C is58EC50
//(RET4, no side effects). A Vehicle route-reservation release must NOT run.
export function nativeRemovePrivatePedestrianQueueRecord(records,id,providers){
 if(!Array.isArray(records)||records.length>100000||!signed(id)||id<0)throw Error('Original owned private pedestrian queue required');
 for(const row of records){if(!Array.isArray(row)||row.length!==5)throw Error('Original five-word private pedestrian queue required');if(row[4]!==id)continue;
  const actor=call(providers,'getActor',id);if(!actor)throw Error('Original live private pedestrian actor required');
  row[4]=0xffffffff;actor.sourceReference=[...pedestrianActorSourceReference];return true;
 }return false;
}
//Complete83E680 over the actual source reference and per-Unit private queues.
export function nativeRemovePrivatePedestrianQueue(state,id,queueIdentity,providers){
 const common=call(providers,'getCommon',id);if(!signed(common?.sinkIndex)||!signed(queueIdentity))throw Error('Original private pedestrian common state required');
 if(common.sinkIndex<0||queueIdentity<0)return false;
 const actor=call(providers,'getActor',id);if(actor===null)return false;if(!actor)throw Error('Original private pedestrian actor result required');
 const unit=call(providers,'unitReferenceIndex',actor.sourceReference);if(!signed(unit))throw Error('Original resolved pedestrian source index required');if(unit===-1)return false;
 if(!(state?.sourceStates instanceof Map))throw Error('Original pedestrian source queue map required');const source=state.sourceStates.get(unit);if(!source)return false;
 const path=queueIdentity>>1;if(!Array.isArray(source.pathRows)||path>=source.pathRows.length)return false;
 return nativeRemovePrivatePedestrianQueueRecord(source.pathRows[path].queues[queueIdentity&1],id,providers);
}
