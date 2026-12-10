import {nativeRouteCostRefreshPath} from './route-cost-update.js';

const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));

// 00713700's newly constructed count records have zero count and an empty
// auxiliary vector. This joins those records to the existing scalar view;
// it cannot reconstruct lost records from a nonzero scalar count.
export function nativeBindRouteTargetStorage(context){
 if(!Array.isArray(context?.continuationCounts)||context.continuationCounts.length!==2||
  context.continuationCounts.some(rows=>!Array.isArray(rows))||context.directional!==undefined)
  throw Error('Original cold route target storage required');
 if(context.continuationCounts.some(rows=>rows.some(count=>count!==0)))throw Error('Original nonempty route target records cannot be inferred');
 context.directional=context.continuationCounts.map((rows,side)=>rows.map((count,path)=>{
  return{get count(){return context.continuationCounts[side][path];},
   set count(value){context.continuationCounts[side][path]=value;},records:[]};
 }));
 return context;
}

// Complete0089fbc0 including00c2cf80 lower_bound and0089fa70 insertion.
// The count and the target list are distinct: even a clamped delta appends
// its source target record, preserving equal-parameter insertion order.
export function nativeRegisterRouteTarget(context,path,direction,parameter,key,delta,providers){
 const row=context?.directional?.[direction]?.[path],counts=context?.continuationCounts?.[direction];
 if(!signed(path)||path<0||![0,1].includes(direction)||!finite(parameter)||!word(key)||!signed(delta)||
  !signed(context?.totalCount)||!word(context.field34)||!signed(row?.count)||!Array.isArray(row.records)||
  !Array.isArray(counts)||counts[path]!==row.count||row.records.some(record=>!finite(record?.parameter)||!word(record.key)))
  throw Error('Original directional route target record and scalar count ownership required');
 if(providers?.refreshPath!==undefined&&typeof providers.refreshPath!=='function')throw Error('Original route path refresh interface required');
 parameter=Math.fround(parameter);
 const applied=Math.max(-row.count|0,delta),count=row.count+applied|0;
 row.count=count;counts[path]=count;context.totalCount=context.totalCount+applied|0;
 context.field34=(context.field34+1)>>>0;
 let low=0,high=row.records.length;
 while(low<high){const middle=low+((high-low)>>1);if(row.records[middle].parameter<parameter)low=middle+1;else high=middle;}
 row.records.splice(low,0,{parameter,key});
 if(providers?.refreshPath!==undefined){
  providers.refreshPath(path);
 }else nativeRouteCostRefreshPath(context,path,providers);
 return low;
}

//Whole0089F9B0. Source subtraction clamps its operand against NEGATIVE
//current count; it still changes field34 and refreshes when key is absent.
export function nativeRemoveRouteTarget(context,path,direction,key,delta,providers){
 const row=context?.directional?.[direction]?.[path],counts=context?.continuationCounts?.[direction];
 if(!signed(path)||path<0||![0,1].includes(direction)||!word(key)||!signed(delta)||!signed(row?.count)||!Array.isArray(row.records)||!Array.isArray(counts)||counts[path]!==row.count||!signed(context.totalCount)||!word(context.field34))throw Error('Original directional target removal storage required');
 const applied=Math.max((-row.count)|0,delta);row.count=(row.count-applied)|0;context.totalCount=(context.totalCount-applied)|0;context.field34=(context.field34-1)>>>0;
 const index=row.records.findIndex(record=>record.key===key);if(index>=0)row.records.splice(index,1);
 if(providers?.refreshPath!==undefined){if(typeof providers.refreshPath!=='function')throw Error('Original target removal path refresh required');providers.refreshPath(path);}else nativeRouteCostRefreshPath(context,path,providers);
 return index;
}
