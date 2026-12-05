// Complete 0089daa0. The caller supplies the original random-index stream
// and handler removal service; this is not queue sorting or compaction.
export function nativeVehicleRetireQueueEntries(records,attempts,providers){
 if(!Array.isArray(records)||!records.every(row=>Array.isArray(row)&&row.length===5&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))||
    !Number.isInteger(attempts)||attempts< -0x80000000||attempts>1000000||
    typeof providers?.drawIndex!=='function'||typeof providers?.removeAgent!=='function')
  throw Error('Original vehicle retirement records and providers required');
 if(attempts<1)return 0;
 if(!records.length)throw Error('Original retirement requires a nonempty queue');
 const count=records.length;let removed=0;
 for(let i=0;i<attempts;i++){
  const index=providers.drawIndex(count);
  if(!Number.isInteger(index)||index<0||index>=count)throw Error('Original random queue index required');
  const row=records[index],identity=row[4];
  if(identity===0xffffffff)continue;
  row[4]=0xffffffff;
  const accepted=providers.removeAgent(identity);
  if(typeof accepted!=='boolean')throw Error('Original removal result required');
  if(accepted)removed++;else row[4]=identity;
 }
 return removed;
}
