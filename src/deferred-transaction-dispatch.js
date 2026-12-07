const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const index=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
function validate(row){
 if(!row||!uint(row.kind)||!index(row.transaction)||row.transaction<0||!uint(row.stamp)||!index(row.ruleIndex)||!index(row.targetUnit)||!uint(row.targetStamp))throw Error('Original six-word transaction queue record required');
}

// Complete 005e6450: stable lifetime stamps, all four dispatch paths, and
// records appended by dispatch callbacks are processed in this same pass.
// The callbacks are the corresponding core routines, not actor substitutes.
export function nativeDispatchTransactionQueue(queue,{transactionStamp,unitStamp,dispatch}={}, {maxRecords=16384}={}){
 if(!Array.isArray(queue)||!Number.isInteger(maxRecords)||maxRecords<1||maxRecords>100000||queue.length>maxRecords||typeof transactionStamp!=='function'||typeof unitStamp!=='function'||!Array.isArray(dispatch)||dispatch.length!==4||dispatch.some(fn=>typeof fn!=='function'))throw Error('Original bounded transaction queue and core dispatch providers required');
 for(const row of queue)validate(row);
 const trace=[];
 for(let cursor=0;cursor<queue.length;cursor++){
  if(cursor>=maxRecords)throw Error('Native transaction dispatch exceeded browser execution bound');
  const row=queue[cursor];validate(row);
  const stamp=transactionStamp(row.transaction);
  if(!uint(stamp))throw Error('Missing original transaction lifetime stamp');
  if(stamp!==row.stamp){trace.push({index:cursor,dispatched:false,reason:'transaction-stamp'});continue;}
  if(row.kind>3){trace.push({index:cursor,dispatched:false,reason:'unknown-kind'});continue;}
  const args=[row.transaction];
  if(row.kind===2)args.push(1);
  if(row.kind===3){
   const targetStamp=unitStamp(row.targetUnit);
   if(!uint(targetStamp))throw Error('Missing original target-unit lifetime stamp');
   args.push(targetStamp===row.targetStamp?row.targetUnit:-1,row.ruleIndex);
  }
  dispatch[row.kind](...args);
  trace.push({index:cursor,dispatched:true,kind:row.kind,args});
 }
 queue.length=0;
 return{trace};
}
