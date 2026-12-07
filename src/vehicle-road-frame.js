import {nativeVehicleCompactQueue} from './vehicle-queue-compaction.js';
import {nativeVehicleStepRoadRecord} from './vehicle-road-record-step.js';
import {nativeVehicleCommitRoadPoses} from './vehicle-pose-commit.js';
import {nativeVehicleRetireQueueEntries} from './vehicle-queue-retirement.js';

const fields=['previousParameter','nextParameter','previousLane','nextLane'];
function decode(words){
 const bytes=new DataView(new ArrayBuffer(20));
 words.forEach((word,i)=>bytes.setUint32(i*4,word,true));
 return Object.fromEntries([...fields.map((key,i)=>[key,bytes.getFloat32(i*4,true)]),['agentId',bytes.getInt32(16,true)]]);
}
function encode(record,words){
 const bytes=new DataView(new ArrayBuffer(20));
 fields.forEach((key,i)=>bytes.setFloat32(i*4,record[key],true));bytes.setInt32(16,record.agentId,true);
 for(let i=0;i<5;i++)words[i]=bytes.getUint32(i*4,true);
}

// Ordinary-road portion of 00736080, with intervening planning supplied by
// the caller. No junction queues are supported. Raw storage is shared with enqueue(). All
// road movement precedes all pose commits; compaction belongs to NEXT frame.
// This requires already planned, admitted actors. It does not create trips.
export function nativeVehicleStepRoadFrame(input,delta){
 const {primary,secondary,getAgent,getCommon,context,retirement,prepare}=input??{};
 if(!Array.isArray(primary)||!Array.isArray(secondary)||primary.length>16384||secondary.length>16384||
    typeof getAgent!=='function'||typeof getCommon!=='function'||typeof prepare!=='function'||!context||
    typeof retirement?.attempts!=='function'||typeof retirement?.drawIndex!=='function'||typeof retirement?.removeAgent!=='function'||
    !Number.isFinite(delta)||delta<0||!Number.isFinite(Math.fround(delta)))
  throw Error('Original planned road frame and retirement providers required');
 const pools=[primary,secondary];
 // Validate storage throughout before cleanup mutates any queue.
 const queues=[],owners=new Set();
 for(const pool of pools)for(const road of pool){
  if(!Array.isArray(road?.queues)||road.queues.length!==2)throw Error('Two original directional road queues required');
  for(const records of road.queues){
   if(!Array.isArray(records)||records.length>100000||!records.every(row=>Array.isArray(row)&&row.length===5&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)))
    throw Error('Original five-word road queue storage required');
   if(owners.has(records))throw Error('Original road queues must have distinct ownership');
   owners.add(records);queues.push(records);
  }
 }
 // 0071e920 (007235a0 junction cleanup is outside this ordinary-road slice).
 for(const records of queues)nativeVehicleCompactQueue(records);
 // Caller owns original pre-movement lifecycle and planning services.
 prepare();
 for(const pool of pools)for(const [path,road] of pool.entries())for(let direction=0;direction<2;direction++){
  const records=road.queues[direction];
  // 007339e0 snapshots this queue's end before walking it.
  const count=records.length;
  for(let index=0;index<count;index++){
   const words=records[index],record=decode(words);
   if(record.agentId<0||record.previousParameter!==record.nextParameter)continue;
   nativeVehicleStepRoadRecord({record,agent:getAgent(record.agentId),common:getCommon(record.agentId),pose:road.pose},path,direction,road.samples,delta,context);
   encode(record,words);
  }
 }
 const results=[];
 for(const [poolIndex,pool] of pools.entries())for(const [path,road] of pool.entries())for(let direction=0;direction<2;direction++){
  const records=road.queues[direction];if(!records.length)continue;
  const decoded=records.map(decode);
  const result=nativeVehicleCommitRoadPoses({...road.pose,direction,records:decoded,getAgent,getCommon});
  decoded.forEach((record,i)=>encode(record,records[i]));
  let removed=0;
  // Only the primary-road pose loop consumes its Boolean result in source.
  if(poolIndex===0&&result){
   const count=retirement.attempts(path,direction);
   if(!Number.isInteger(count)||count<0)throw Error('Original retirement attempt count required');
   removed=nativeVehicleRetireQueueEntries(records,count===0?1:count,{
    drawIndex:limit=>retirement.drawIndex(limit,path,direction),
    removeAgent:id=>retirement.removeAgent(id,path,direction)});
  }
  results.push({pool:poolIndex,path,direction,result,removed});
 }
 return results;
}
