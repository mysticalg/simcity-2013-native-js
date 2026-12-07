const fields=['previousParameter','nextParameter','previousLane','nextLane'],word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
// A live normalized view of the original five-word lane record. Keeping raw
// backing storage avoids a second queue that could diverge after transfer or
// serialize stale IDs/parameters during offline replay.
export function nativeCarQueueRecordView(row){
 if(!Array.isArray(row)||row.length!==5||!row.every(word))throw Error('Original five-word car queue record required');
 const bytes=new DataView(new ArrayBuffer(4)),view={};
 for(const [index,key]of fields.entries())Object.defineProperty(view,key,{enumerable:true,get(){bytes.setUint32(0,row[index],true);return bytes.getFloat32(0,true);},set(value){if(!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw Error('Original finite car queue parameter required');bytes.setFloat32(0,value,true);row[index]=bytes.getUint32(0,true);}});
 Object.defineProperty(view,'agentId',{enumerable:true,get:()=>row[4]|0,set(value){if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)throw Error('Original signed car queue ID required');row[4]=value>>>0;}});
 return view;
}
