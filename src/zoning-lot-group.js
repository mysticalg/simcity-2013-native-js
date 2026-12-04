// Base SC::cLotGroup operations 00857d70/00857f60. Group eligibility and
// derived cMetaLot ownership/preview caches are separate native operations.
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const handle=id=>id===null||(typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&parseInt(id.slice(8),16)<=0x7fffffff);
function groupState(group){
  if(!group||!finite(group.weight)||!finite(group.start)||!finite(group.end)||!uint32(group.categoryMask)||!Array.isArray(group.center)||group.center.length!==3||!group.center.every(finite)||![group.previous,group.next,group.pathId,group.anchorId].every(handle)||!Array.isArray(group.members)||!Array.isArray(group.parcels))throw Error('Invalid native LotGroup state');
}
export function validateNativeZoningLotGroupSnapshot(group){
  groupState(group);
  if(!group.members.every(id=>id!==null&&handle(id))||group.parcels.some(i=>!Number.isInteger(i)||i<0||i>0x7fffffff))throw Error('Invalid native LotGroup snapshot collections');
}
function frontageState(row){
  if(!row||row.id===null||!handle(row.id)||![row.previous,row.next,row.pathId].every(handle)||![row.start,row.end,row.frontageLength].every(finite)||!Array.isArray(row.center)||row.center.length!==3||!row.center.every(finite)||!Array.isArray(row.parcelIndices)||row.parcelIndices.some(i=>!Number.isInteger(i)||i< -1||i>0x7fffffff))throw Error('Invalid native LotGroup frontage');
}
function parcelAt(parcels,index){
  if(!Number.isInteger(index)||index<0||index>0x7fffffff)throw Error('Invalid native LotGroup parcel index');
  const parcel=parcels.get(index);
  if(!parcel||typeof parcel.active!=='boolean'||!uint32(parcel.mask)||!uint32(parcel.references)||!parcel.references)throw Error('Invalid native LotGroup parcel reference');
  return parcel;
}
function preflight(parcels,removed,added,destroyParcel){
  if(!(parcels instanceof Map))throw Error('Invalid native LotGroup parcel pool');
  const counts=new Map();
  for(const [list,delta] of [[removed,-1],[added,1]])for(const index of list){
    const parcel=parcelAt(parcels,index),count=(counts.get(index)??parcel.references)+delta;
    if(count<0||count>0xffffffff)throw Error('Native LotGroup parcel reference overflow');
    if(count===0&&typeof destroyParcel!=='function')throw Error('Native LotGroup release requires parcel destruction');
    counts.set(index,count);
  }
}
function retain(parcels,indices){for(const index of indices)parcelAt(parcels,index).references++;}
function release(parcels,indices,destroyParcel){for(const index of indices){const parcel=parcelAt(parcels,index);if(--parcel.references===0)destroyParcel(index,parcel);}}
export function emptyNativeZoningLotGroup(categoryMask){
  if(!uint32(categoryMask))throw Error('Invalid native LotGroup category mask');
  return {weight:0,previous:null,next:null,start:0,end:0,parcels:[],center:[0,0,0],pathId:null,anchorId:null,members:[],categoryMask};
}
export function clearNativeZoningLotGroupParcels(group,parcels,{destroyParcel}={}){
  groupState(group);preflight(parcels,group.parcels,[],destroyParcel);
  release(parcels,group.parcels,destroyParcel);group.parcels=[];group.previous=null;group.next=null;
}
export function initializeNativeZoningLotGroup(group,frontage,parcels,{destroyParcel}={}){
  groupState(group);frontageState(frontage);
  if(!(parcels instanceof Map))throw Error('Invalid native LotGroup parcel pool');
  const added=[];
  // Native initialization considers only the first associated parcel. It does
  // not search later entries when that first one is absent, inactive or masked.
  if(group.categoryMask&&frontage.parcelIndices.length){
    const index=frontage.parcelIndices[0],parcel=parcels.get(index);
    if(index>=0&&parcel?.active&&(group.categoryMask&parcel.mask)!==0)added.push(index);
  }
  preflight(parcels,group.parcels,added,destroyParcel);
  release(parcels,group.parcels,destroyParcel);retain(parcels,added);
  Object.assign(group,{weight:f(frontage.frontageLength),previous:frontage.previous,next:frontage.next,start:f(frontage.start),end:f(frontage.end),parcels:added,center:frontage.center.map(f),pathId:frontage.pathId,anchorId:frontage.id,members:[frontage.id]});
}
export function appendNativeZoningLotGroup(group,frontage,parcels,options){
  groupState(group);frontageState(frontage);
  if(group.anchorId===null){initializeNativeZoningLotGroup(group,frontage,parcels,options);return true;}
  if(!(parcels instanceof Map))throw Error('Invalid native LotGroup parcel pool');
  const added=[];
  if(group.categoryMask)for(const index of frontage.parcelIndices){
    const parcel=parcels.get(index);
    if(!parcel)throw Error('Invalid native LotGroup associated parcel');
    // Unlike initialization, native append relies on its caller's live-record
    // precondition and does not test the parcel generation/active flag here.
    if((group.categoryMask&parcel.mask)!==0)added.push(index);
  }
  preflight(parcels,[],added);
  const incomingWeight=f(frontage.frontageLength),oldWeight=f(group.weight),weight=f(oldWeight+incomingWeight),reciprocal=f(1/weight),incomingFactor=f(reciprocal*incomingWeight),oldFactor=f(reciprocal*oldWeight);
  const center=frontage.center.map((n,i)=>f(f(f(group.center[i])*oldFactor)+f(f(n)*incomingFactor)));
  if(!finite(weight)||!center.every(finite))throw Error('Nonfinite native LotGroup weighted center');
  if(group.previous===frontage.id)group.previous=frontage.previous;
  else if(group.next===frontage.id){group.anchorId=frontage.id;group.next=frontage.next;}
  retain(parcels,added);group.parcels.push(...added);
  const start=f(frontage.start),end=f(frontage.end);
  group.start=f(group.start)<start?f(group.start):start;group.end=f(group.end)>end?f(group.end):end;
  group.weight=weight;group.center=center;group.members.push(frontage.id);return false;
}
