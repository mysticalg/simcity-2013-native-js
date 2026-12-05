import{nativeRoutePathFlags}from'./route-context-inputs.js';
const MAX=Math.fround(3.4028234663852886e38);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
// 0089ffb0 over recovered logical count/cost/flag fields. JS arrays replace
// native vector allocation; auxiliary count-entry storage is not fabricated.
export function nativeRouteContextResizeTables(state,size,definitions){
 if(!integer(size,0,100000))throw Error('Original route table size exceeds browser guard');
 if(!state||!Array.isArray(state.continuationCounts)||state.continuationCounts.length!==2||!state.continuationCounts.every(Array.isArray)||!Array.isArray(state.costRecords)||state.costRecords.length!==2||!state.costRecords.every(Array.isArray)||!Array.isArray(state.pathFlags)||!Array.isArray(state.pathStates)||!Array.isArray(state.heap?.records)||!Array.isArray(state.heap?.entries))throw Error('Original resizable route tables required');
 if(!definitions||['definitionCount','getDefinition','getProperty'].some(key=>typeof definitions[key]!=='function'))throw Error('Original route path-flag providers required');
 const old=state.costRecords[0].length;
 if(state.costRecords[1].length!==old||state.continuationCounts.some(rows=>rows.length!==old)||state.pathFlags.length!==old||state.pathStates.length!==old||state.heap.records.length!==old*2)throw Error('Original route table sizes do not match');
 for(let path=0;path<old;path++)for(const side of[0,1])if(state.heap.records[path*2|side]!==state.costRecords[side][path])throw Error('Original route table/heap alias required');
 if(state.heap.entries.some(id=>!integer(id,0,old*2-1)||id>=size*2))throw Error('Route table shrink would retain an out-of-range queued record');
 // Native count vectors precede cost vectors. The count's first word is zero;
 // auxiliary pointers/padding are outside this recovered scalar representation.
 for(const rows of state.continuationCounts){while(rows.length<size)rows.push(0);rows.length=size;}
 for(const rows of state.costRecords){while(rows.length<size)rows.push({priority:0,index:-1,value:MAX,desired:MAX});rows.length=size;}
 for(let path=old;path<size;path++)state.heap.records.push(state.costRecords[0][path],state.costRecords[1][path]);state.heap.records.length=size*2;
 for(const rows of[state.pathFlags,state.pathStates]){while(rows.length<size)rows.push(0);rows.length=size;}
 // This refresh applies to all retained paths too, including unchanged size.
 for(let path=0;path<size;path++)nativeRoutePathFlags(state,path,definitions);
}
