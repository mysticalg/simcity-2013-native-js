const index=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const functions=value=>Array.isArray(value)&&value.length<=65536&&value.every(fn=>typeof fn==='function');

// Complete 005d4dd0 over registered core interfaces. Observer arguments are
// (transaction,id); handler arguments are (id,transaction). The observer count
// is snapshotted, but current observer/handler storage is read after callbacks.
export function nativeStartCoreTransaction(state,id,transaction,{resolveHandler}={}){
 if(!state||!Number.isInteger(state.busy)||state.busy<0||state.busy>255||!functions(state.observers)||!functions(state.handlers)||!index(id)||id<0||!transaction||transaction.id!==id||!Number.isInteger(transaction.handler)||transaction.handler<0||transaction.handler>0xffffffff||typeof resolveHandler!=='function')throw Error('Original core startup state, transaction and handler registry required');
 const handlerIndex=resolveHandler(transaction.handler);
 if(!index(handlerIndex))throw Error('Missing original handler registry index');
 transaction.handlerIndex=handlerIndex;
 if(handlerIndex<0)return{started:false,handlerIndex};
 const previousBusy=state.busy,count=state.observers.length;
 state.busy=1;
 let started=false;
 try{
  for(let i=0;i<count;i++){
   const observer=state.observers[i];if(typeof observer!=='function')throw Error('Original startup observer became unavailable');
   observer(transaction,id);
  }
  if(!Array.isArray(state.handlers))throw Error('Original startup handler interfaces became unavailable');
  if(state.handlers.length){
   const handler=state.handlers[transaction.handlerIndex];
   if(typeof handler!=='function')throw Error('Original startup handler index is not registered');
   handler(id,transaction);started=true;
  }
 }finally{state.busy=previousBusy;}
 return{started,handlerIndex:transaction.handlerIndex};
}
