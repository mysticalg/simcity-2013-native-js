// 007270f0: insertion/state effects, with resolved native scene context.
// Records are five uint32 words so float/NaN bit patterns survive the same
// 20-byte copy. The owning queue must append the returned record only once.
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,word=n=>integer(n,0,0xffffffff),signed=n=>integer(n,-0x80000000,0x7fffffff);
function record(row){if(!Array.isArray(row)||row.length!==5||!row.every(word))throw Error('Invalid original 20-byte lane record');return row;}
export function nativeVehicleQueueInsertion(input){
 if(!input||!Array.isArray(input.records)||!word(input.flags)||!signed(input.storedContext)||!signed(input.displayContext))throw Error('Missing original queue insertion state');
 const entry=record(input.record),result={inserted:false,flags:input.flags,storedContext:input.storedContext,displayContext:input.displayContext,sceneChanges:[],record:null,contextQueries:0};
 for(const row of input.records)if(record(row)[4]===entry[4])return result;
 if(!signed(input.pathIndex)||input.pathIndex< -1)throw Error('Invalid original insertion path');
 let flags=input.flags>>>0;
 if(input.pathIndex===-1)flags=(flags&0xf7ffffff)>>>0;
 else{
  if(!integer(input.pathFlags,0,255)||!signed(input.contextIndex))throw Error('Missing original path/scene context');
  flags=(input.pathFlags&1)?(flags|0x08000000)>>>0:(flags&0xf7dfffff)>>>0;result.contextQueries=1;
  if(input.contextIndex<0){
   if(flags&0x20000000){flags=(flags&0xdfffffff)>>>0;result.sceneChanges.push({agent:entry[4],context:input.storedContext});result.displayContext=input.storedContext;result.storedContext=-1;}
  }else if(!(flags&0x20000000)||input.displayContext!==input.contextIndex){
   flags=(flags|0x20000000)>>>0;result.sceneChanges.push({agent:entry[4],context:input.contextIndex});
   if(input.storedContext===-1)result.storedContext=input.displayContext;
   result.displayContext=input.contextIndex;
  }
 }
 return {...result,inserted:true,flags,record:[...entry]};
}
