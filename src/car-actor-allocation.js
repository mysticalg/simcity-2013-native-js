// Browser host policy, NOT recovered original constructor defaults. 00728e30
// constructs a temporary Vehicle in uninitialized stack storage, 00725fa0
// leaves its curve/sample/inverse/cache bytes untouched, and 00725370 copies
// those bytes. Native stack contents are not a portable numeric game constant.
// Fresh browser storage has deterministic zero backing bytes. Source writes,
// resets, copies and saved actors retain their own values thereafter.
export const nativeCarActorAllocationPolicy=Object.freeze({
 format:1,id:'browser-fresh-zero-backing-v1',kind:'browser-host-policy',
 byteLength:0x1d8,freshByte:0,
 sourceCodeSha256:'d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39',
 allocationRoutine:'00728e30',constructorRoutine:'00725fa0',copyRoutine:'00725370',resetRoutine:'00725790',
});
export function nativeAllocateCarActorStorage(){
 const memory=new DataView(new ArrayBuffer(nativeCarActorAllocationPolicy.byteLength));
 return {
  allocationPolicy:{format:1,id:nativeCarActorAllocationPolicy.id},
  rows:Array.from({length:12},(_,index)=>{const at=0x9c+index*4;return [memory.getInt16(at,true),memory.getUint8(at+2),memory.getUint8(at+3)];}),
  reservations:[],routeState:{words:Array.from({length:14},(_,index)=>memory.getUint32(0x64+index*4,true))},
  curve:Array.from({length:4},(_,index)=>Array.from({length:3},(_,axis)=>memory.getFloat32(4+axis*16+index*4,true))),
  curveSamples:Array.from({length:10},(_,index)=>memory.getFloat32(0x134+index*4,true)),
  inverse38:memory.getFloat32(0x3c,true),
 };
}

// A restore is not a fresh allocation. In particular the unpublished audit
// snapshots containing explicit unknown sample storage cannot acquire zeros
// here. Reject them before City restore commits; leave the supplied snapshot
// intact. Earlier snapshots with fully known bytes retain those exact values.
export function nativeValidateSavedCarActorStorage(actor){
 const policy=actor?.allocationPolicy;
 if(policy!==undefined&&(policy?.format!==1||policy.id!==nativeCarActorAllocationPolicy.id))throw Error('Unsupported saved browser Vehicle allocation policy');
 const finite=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));
 if(!Array.isArray(actor?.curveSamples)||actor.curveSamples.length!==10||!actor.curveSamples.every(finite)||!Array.isArray(actor.curve)||actor.curve.length!==4||actor.curve.some(point=>!Array.isArray(point)||point.length!==3||!point.every(finite))||!finite(actor.inverse38)||!finite(actor.field1a0))
  throw Error('Pre-release Vehicle snapshot has unknown backing storage; saved values were not changed');
 return actor;
}
