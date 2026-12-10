import {nativeCoreSinkCapacity,nativeCoreSinkLimit} from './core-sink-capacity.js';

const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original sink refresh consumer required: '+key);return p[key](...args);};
// Complete 005d4fe0 control. Refresh registered sink capacities; this is not
// transaction startup or general unit-rule scheduling.
export function nativeRefreshCoreUnitSinks(state,unitIndex,includeLimit,providers){
 const unit=state?.units?.[unitIndex];if(!signed(unitIndex)||unitIndex<0||!unit||!signed(unit.definitionIndex)||!Array.isArray(unit.deliveryRules)||unit.deliveryRules.length>65536||typeof includeLimit!=='boolean')throw Error('Original sink refresh unit/bindings required');
 const definition=call(providers,'unitDefinition',unit.definitionIndex),count=unit.deliveryRules.length;
 for(let index=0;index<count;index++){
  const key=unit.deliveryRules[index]?.targetIndex;if(!signed(key))throw Error('Original registered sink target index required');if(key<0)continue;
  const target=state.targetRecords?.[key],binding=definition?.deliveryBindings?.[index];if(!target||!signed(target.sinkIndex)||!binding)throw Error('Original sink refresh target/definition required');
  if(includeLimit){
   const limit=providers?.sinkLimit===undefined
    ?nativeCoreSinkLimit(state,unitIndex,target.sinkIndex,binding,providers)
    :call(providers,'sinkLimit',unitIndex,target.sinkIndex,binding);
   if(!signed(limit))throw Error('Original refreshed sink limit required');
   target.limit10=limit;
  }
  const capacity=providers?.sinkCapacity===undefined
   ?nativeCoreSinkCapacity(state,unitIndex,target.sinkIndex,binding,providers)
   :call(providers,'sinkCapacity',unitIndex,target.sinkIndex,binding);
  if(!signed(capacity))throw Error('Original refreshed sink capacity required');
  target.capacity=capacity;
 }
}
