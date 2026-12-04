// Installed 006dc680, including endpoint stores 00862fa0/00862fe0.
// This binds an allocated frontage to a path/range and updates explicit links.
// The caller owns the live generation-aware pools and persistent allocation.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function handle(id,nullable=false){
  if(id===null&&nullable)return;
  if(typeof id!=='string'||!/^[0-9a-f]{16}$/.test(id)||Number(BigInt('0x'+id)&0xffffffffn)>0x7fffffff)throw Error('Invalid native frontage binding handle');
}
function validateRecord(record,id){
  if(!record||record.id!==id||![record.start,record.end,record.pathLength].every(finite)||typeof record.pathAllowed!=='boolean')throw Error('Invalid native frontage binding record');
  handle(record.pathId,true);handle(record.previous,true);handle(record.next,true);
}
export function nativeZoningFrontageRange(metadata){
  if(!metadata||![metadata.side,metadata.distance,metadata.total,metadata.startFraction].every(finite)||f(metadata.total)<=0)throw Error('Invalid native frontage binding metadata');
  const side=f(metadata.side),fraction=f(f(metadata.distance)/f(metadata.total));
  const end=f((fraction>1?1:fraction)*side),start=f(f(metadata.startFraction)*side);
  if(![start,end].every(Number.isFinite))throw Error('Nonfinite native frontage binding range');
  return {side,start:start>end?end:start,end:end>start?end:start,pathLength:f(metadata.total)};
}
export function bindNativeZoningFrontage({id,previousId,metadata},{frontages,paths,endpoints,pathTypeMask}){
  handle(id);handle(previousId,true);handle(metadata?.pathId,true);
  if(!(frontages instanceof Map)||!(paths instanceof Map)||!Array.isArray(pathTypeMask)||pathTypeMask.length!==8||!pathTypeMask.every(uint32))throw Error('Invalid native frontage binding pools or mask');
  const range=nativeZoningFrontageRange(metadata);
  for(const key of ['at20','at30']){
    if(!Array.isArray(endpoints?.[key])||endpoints[key].length!==2)throw Error('Invalid native frontage path endpoints');
    endpoints[key].forEach(id=>handle(id,true));
  }
  const record=frontages.get(id);validateRecord(record,id);
  const previous=previousId===null?null:frontages.get(previousId);
  if(previous)validateRecord(previous,previousId);
  const path=paths.get(metadata.pathId);
  if(path&&(!uint32(path.pathType)||path.id!==metadata.pathId))throw Error('Invalid native frontage path type');
  // Resolve/validate all inputs before mutating either record or its path.
  record.start=range.start;record.end=range.end;
  record.pathLength=range.pathLength;record.pathId=metadata.pathId;
  if(previous){
    if(range.side<0){record.next=previousId;previous.previous=id;}
    else{record.previous=previousId;previous.next=id;}
  }else if(range.side>0)endpoints.at30[0]=id;
  else endpoints.at20[1]=id;
  // A stale/missing path leaves the existing byte unchanged in the native
  // routine; an out-of-range resolved type explicitly clears it.
  if(path)record.pathAllowed=path.pathType<256&&(pathTypeMask[path.pathType>>>5]&(1<<(path.pathType&31)))!==0;
  return record;
}
