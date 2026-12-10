const f=Math.fround;
const index=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original Signal transport owner required: '+key);return p[key](...args);};
const commonFor=(state,id)=>{const common=state?.records?.get(id);if(!index(id)||id<0||!common||!index(common.sinkIndex)||!Number.isFinite(common.elapsed)||!Number.isFinite(common.lifetime))throw Error('Original Signal common record required');return common;};
const receivers=(value)=>{if(value!==null&&(!Array.isArray(value)||value.length>100000||!value.every(n=>index(n)&&n>=0)))throw Error('Original Signal receiver vector required');return value;};
const sinkFor=(providers,id)=>{const sink=call(providers,'sink',id);if(!index(sink?.sinkIndex)||!index(sink.unitIndex)||!index(sink.ruleIndex))throw Error('Original Signal sink registration required');return sink;};

// Complete logical 00751a50, after the real 0089ec70 common initializer. Signal
// destinations are receivers registered against the transaction's SOURCE Unit
// reference. The native loops retain the last candidate-type match.
export function nativeInitializeSignalTransport(state,id,transaction,providers){
 call(providers,'initializeCommon',id,transaction);
 const common=commonFor(state,id),rows=receivers(call(providers,'sourceReceivers',transaction));
 if(rows===null||!rows.length)return common;
 if(!Array.isArray(common.candidates)||common.candidates.length>4096||!common.candidates.every(n=>index(n)&&n>=0))throw Error('Original Signal candidate vector required');
 for(const candidate of common.candidates){const count=rows.length;for(let i=0;i<count;i++)if(sinkFor(providers,rows[i]).sinkIndex===candidate){common.sinkIndex=candidate;break;}}
 return common;
}

// Complete logical 007518a0. Completion is attempted before elapsed time is
// advanced, and a successful core delivery skips that advancement entirely.
// Source validity, receiver lookup, core eligibility/application and lifetime
// progression are their real owners; there is no proximity or road substitute.
export function nativeUpdateSignalTransport(state,delta,providers){
 if(!(state?.records instanceof Map)||!Array.isArray(state.active)||state.active.length>100000||!Number.isFinite(delta)||!Number.isFinite(f(delta))||!uint(state.delivered)||!uint(state.advanced))throw Error('Original Signal state and finite delta required');
 delta=f(delta);if(delta===0)return;
 const count=state.active.length;
 for(let cursor=0;cursor<count;cursor++){
  const id=state.active[cursor],common=commonFor(state,id);
  if(common.elapsed>=common.lifetime){
   let delivered=false;
   if(common.sinkIndex>=0){
    const transaction=call(providers,'transaction',id),source=call(providers,'sourceUnit',transaction);
    if(source!==null){
     //Unit+C is its entry RESOURCE identity:622960 reads the saved identity
     //there before registry+78 resolution, and621de3 copies entry+8 into it.
     //Retain the old fixture field name only as a compatibility adapter.
     const entryIdentity=source?.entryIdentity??source?.definitionPointer;
     if(!uint(entryIdentity)||!Number.isInteger(source.inactiveByte)||source.inactiveByte<0||source.inactiveByte>255)throw Error('Original Signal source Unit state required');
     if(entryIdentity!==0&&source.inactiveByte===0){
      const rows=receivers(call(providers,'sourceReceivers',transaction));
      if(rows!==null){const size=rows.length;for(let i=0;i<size;i++){
       const sink=sinkFor(providers,rows[i]);if(sink.sinkIndex!==common.sinkIndex)continue;
       if(sink.unitIndex>=0&&sink.ruleIndex>=0){
        const allowed=call(providers,'canDeliver',id,sink.unitIndex,sink.ruleIndex);if(typeof allowed!=='boolean')throw Error('Original Signal core eligibility result required');
        if(allowed){call(providers,'deliver',id,sink.unitIndex,sink.ruleIndex);common.sinkIndex=-1;state.delivered=(state.delivered+1)>>>0;delivered=true;}
       }
       break;
      }}
     }
    }
   }
   if(delivered)continue;
   call(providers,'advanceDestination',id,common);common.sinkIndex=-1;state.advanced=(state.advanced+1)>>>0;
  }
  common.elapsed=f(common.elapsed+delta);
 }
}

// 00751b30 appends every registration, including duplicate IDs. 00751b70
// removes every matching ID using swap-with-last, retaining native order.
export function nativeRegisterSignalReceiver(registry,reference,id){
 if(!(registry instanceof Map)||typeof reference!=='string'||!index(id)||id<0)throw Error('Original Signal receiver registry/key required');
 let rows=registry.get(reference);if(rows===undefined){rows=[];registry.set(reference,rows);}receivers(rows);if(rows.length>=100000)throw Error('Signal receiver bound exceeded');rows.push(id);return true;
}
export function nativeUnregisterSignalReceiver(registry,reference,id){
 if(!(registry instanceof Map)||typeof reference!=='string'||!index(id)||id<0)throw Error('Original Signal receiver registry/key required');
 let rows=registry.get(reference);if(rows===undefined){rows=[];registry.set(reference,rows);}receivers(rows);
 for(let i=0;i<rows.length;)if(rows[i]===id){rows[i]=rows.at(-1);rows.pop();}else i++;
}
