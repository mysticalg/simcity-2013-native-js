const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)));
//Whole005D50C0 over actual registered target/Unit arrays. Observer and
//handler removal interfaces stay separate from their registration callbacks.
export function nativeUnregisterCoreUnitSinks(state,unitIndex,constructorPosition,providers){
 const unit=state?.units?.[unitIndex],pool=state?.targetPool;
 if(!signed(unitIndex)||unitIndex<0||!unit||!signed(unit.definitionIndex)||!Array.isArray(unit.deliveryRules)||!pool||!signed(pool.size)||pool.size<0||!Array.isArray(pool.free)||!Array.isArray(state.targetRecords)||!Array.isArray(state.sinkRemovalObservers)||!Array.isArray(state.sinkRemovalHandlers)||!Number.isInteger(state.busy)||state.busy<0||state.busy>255||!vector(constructorPosition)||typeof providers?.unitDefinition!=='function'||typeof providers.sinkHandlerIndices!=='function')throw Error('Original Unit target-removal owners required');
 const definition=providers.unitDefinition(unit.definitionIndex),count=unit.deliveryRules.length;
 if(!Array.isArray(definition?.deliveryBindings)||definition.deliveryBindings.length<count)throw Error('Original target-removal Unit bindings required');
 const removed=[];
 for(let index=0;index<count;index++){
  const cache=unit.deliveryRules[index],targetIndex=cache?.targetIndex;if(!signed(targetIndex))throw Error('Original per-Unit target index required');cache.targetIndex=-1;if(targetIndex<0)continue;
  const target=state.targetRecords[targetIndex];if(targetIndex>=pool.size||pool.free.includes(targetIndex)||!target||target.unitIndex!==unitIndex||target.ruleIndex!==index)throw Error('Original currently allocated Unit target required');
  const busy=state.busy,observerCount=state.sinkRemovalObservers.length;state.busy=1;
  try{for(let observer=0;observer<observerCount;observer++){const call=state.sinkRemovalObservers[observer];if(typeof call!=='function')throw Error('Original target-removal observer required');call(target,targetIndex);}}finally{state.busy=busy;}
  if(state.sinkRemovalHandlers.length){const handlers=providers.sinkHandlerIndices(definition.deliveryBindings[index].sinkIndex);if(!Array.isArray(handlers))throw Error('Original sink handler index list required');const handlerCount=handlers.length;for(let h=0;h<handlerCount;h++){const call=state.sinkRemovalHandlers[handlers[h]];if(typeof call!=='function')throw Error('Original target-removal handler required');call(targetIndex);}}
  Object.assign(target,{sinkIndex:-1,unitIndex:-1,ruleIndex:-1,capacity:0,limit10:0,position:constructorPosition.map(Math.fround)});pool.free.push(targetIndex);removed.push(targetIndex);
 }
 return removed;
}
