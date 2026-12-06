// Complete 0070ff20 + shrinking 007c16b0, over raw 20-byte queue records.
// Preserve retained order and storage slots; identity is a signed int32.
export function nativeVehicleCompactQueue(records){
 if(!Array.isArray(records)||records.length>100000||!records.every(row=>Array.isArray(row)&&row.length===5&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)))
  throw Error('Original five-word vehicle queue records required');
 let destination=0;
 for(let source=0;source<records.length;source++){
  if(records[source][4]>=0x80000000)continue;
  if(destination<source)for(let word=0;word<5;word++)records[destination][word]=records[source][word];
  destination++;
 }
 records.length=destination;
}
