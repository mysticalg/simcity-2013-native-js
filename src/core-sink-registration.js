import {nativeCoreSinkCapacity,nativeCoreSinkLimit} from './core-sink-capacity.js';

const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const vector=(value,count)=>Array.isArray(value)&&value.length===count&&value.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)));
const f=Math.fround;

function transformPoint(point,frame){
 let [x,y,z]=point.map(f);
 if(frame.flags&2){
  const a=frame.axes;
  [x,y,z]=[f(f(f(a[3]*y)+f(a[6]*z))+f(a[0]*x)),
   f(f(f(a[1]*x)+f(a[4]*y))+f(a[7]*z)),
   f(f(f(a[2]*x)+f(a[5]*y))+f(a[8]*z))];
 }
 return [f(f(x*frame.scale)+frame.position[0]),f(frame.position[1]+f(y*frame.scale)),f(frame.position[2]+f(z*frame.scale))];
}

// Complete 005e0790. This target allocator (00623280) is an integer size and
// free stack, distinct from the generation pool used by Units/transactions.
// The template position is the original 00623990 constructor's named vector.
export function nativeRegisterCoreUnitSinks(state,unitIndex,constructorPosition,providers){
 const unit=state?.units?.[unitIndex],pool=state?.targetPool,frame=unit?.frame;
 if(!signed(unitIndex)||unitIndex<0||!unit||!signed(unit.definitionIndex)||!Array.isArray(unit.deliveryRules)||
  !pool||!signed(pool.size)||pool.size<0||!Array.isArray(pool.free)||pool.free.some(n=>!signed(n)||n<0||n>=pool.size)||
  !Array.isArray(state.targetRecords)||!Array.isArray(state.sinkObservers)||!Array.isArray(state.sinkHandlers)||
  !Number.isInteger(state.busy)||state.busy<0||state.busy>255||!vector(constructorPosition,3)||
  !frame||!Number.isInteger(frame.flags)||!vector(frame.position,3)||!vector(frame.axes,9)||
  !Number.isFinite(frame.scale)||!Number.isFinite(f(frame.scale))||typeof providers?.unitDefinition!=='function'){
  throw Error('Original core target allocator, Unit, frame and sink interfaces required');
 }
 const definition=providers.unitDefinition(unit.definitionIndex),count=unit.deliveryRules.length;
 if(!Array.isArray(definition?.deliveryBindings)||definition.deliveryBindings.length<count)throw Error('Original bound Unit sink definitions required');
 const registered=[];
 for(let bindingIndex=0;bindingIndex<count;bindingIndex++){
  const binding=definition.deliveryBindings[bindingIndex],sinkIndex=binding?.sinkIndex;
  if(!signed(sinkIndex))throw Error('Original bound sink index required');
  if(sinkIndex<0)continue;
  const targetIndex=pool.free.length?pool.free.pop():pool.size++;
  unit.deliveryRules[bindingIndex].targetIndex=targetIndex;
  const target={sinkIndex,unitIndex,ruleIndex:bindingIndex,capacity:0,limit10:0,position:transformPoint(constructorPosition,frame)};
  state.targetRecords[targetIndex]=target;
  target.limit10=nativeCoreSinkLimit(state,unitIndex,sinkIndex,binding,providers);
  target.capacity=nativeCoreSinkCapacity(state,unitIndex,sinkIndex,binding,providers);
  const busy=state.busy,observerCount=state.sinkObservers.length;
  state.busy=1;
  try{
   for(let index=0;index<observerCount;index++){
    const observer=state.sinkObservers[index];if(typeof observer!=='function')throw Error('Original registered sink observer required');
    observer(state.targetRecords[targetIndex],targetIndex);
   }
   if(state.sinkHandlers.length){
    if(typeof providers.sinkHandlerIndices!=='function')throw Error('Original sink-to-handler registry required');
    const indices=providers.sinkHandlerIndices(sinkIndex),handlerCount=indices?.length;
    if(!Array.isArray(indices))throw Error('Original sink handler index list required');
    for(let index=0;index<handlerCount;index++){
     const handler=state.sinkHandlers[indices[index]];if(typeof handler!=='function')throw Error('Original registered sink handler required');
     handler(targetIndex,unitIndex,bindingIndex,definition.deliveryBindings[bindingIndex]);
    }
   }
  }finally{state.busy=busy;}
  registered.push(targetIndex);
 }
 return registered;
}
