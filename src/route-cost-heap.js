const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const f=Math.fround;
function heapState(heap){if(!heap||!Array.isArray(heap.entries)||!Array.isArray(heap.records))throw Error('Invalid original route heap');}
function recordAt(heap,id){const record=heap.records[id];if(!integer(id,0,heap.records.length-1)||!record||!Number.isFinite(record.priority)||!Number.isFinite(f(record.priority))||!integer(record.index,-0x80000000,0x7fffffff))throw Error('Invalid original route heap record');return record;}
function queued(heap,id,index){if(index<0||index>=heap.entries.length||heap.entries[index]!==id)throw Error('Original route heap index does not match its record');}
function swap(heap,a,b){const first=recordAt(heap,heap.entries[a]),second=recordAt(heap,heap.entries[b]),index=first.index;first.index=second.index;second.index=index;[heap.entries[a],heap.entries[b]]=[heap.entries[b],heap.entries[a]];}
// 00562030: equal child priorities keep the left child; equal parent priority
// stops. Removal can call this at the old final index after reducing length.
export function nativeRouteHeapSiftDown(heap,index){
 heapState(heap);if(!integer(index,0,heap.entries.length))throw Error('Invalid original route heap cursor');
 const count=heap.entries.length;
 while(true){
  let child=index*2+1;if(child>=count)return;
  const right=index*2+2;
  if(right<count){const leftKey=f(recordAt(heap,heap.entries[child]).priority),rightKey=f(recordAt(heap,heap.entries[right]).priority);if(rightKey<=leftKey&&rightKey!==leftKey)child=right;}
  const parentKey=f(recordAt(heap,heap.entries[index]).priority),childKey=f(recordAt(heap,heap.entries[child]).priority);
  if(parentKey<childKey||parentKey===childKey)return;
  swap(heap,index,child);index=child;
 }
}
// 005620b0: equal priorities do not move a child above its parent.
export function nativeRouteHeapSiftUp(heap,index){
 heapState(heap);if(!integer(index,0,Math.max(0,heap.entries.length-1)))throw Error('Invalid original route heap cursor');
 while(true){const parent=(index-1)>>1;if(parent<0)return;const parentKey=f(recordAt(heap,heap.entries[parent]).priority),childKey=f(recordAt(heap,heap.entries[index]).priority);if(parentKey<childKey||parentKey===childKey)return;swap(heap,index,parent);index=parent;}
}
// 00562110, logical pointer-vector storage represented by stable record IDs.
export function nativeRouteHeapPop(heap){
 heapState(heap);if(heap.entries.length===0)return null;
 const id=heap.entries[0],record=recordAt(heap,id);queued(heap,id,record.index);record.index=-1;
 const last=heap.entries.pop();if(heap.entries.length){recordAt(heap,last).index=0;heap.entries[0]=last;nativeRouteHeapSiftDown(heap,0);}return id;
}
// 00562150 deliberately performs the original downward repair. No different
// generic heap-removal algorithm is substituted here.
export function nativeRouteHeapRemove(heap,id){
 heapState(heap);const record=recordAt(heap,id),index=record.index;if(index<0)return;queued(heap,id,index);
 const last=heap.entries.at(-1);heap.entries[index]=last;recordAt(heap,last).index=index;heap.entries.pop();nativeRouteHeapSiftDown(heap,index);record.index=-1;
}
function priority(value){if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Invalid original route heap priority');return f(value);}
// 00562190 updates an unqueued record too, but does not enqueue it.
export function nativeRouteHeapChangePriority(heap,id,value){
 heapState(heap);const record=recordAt(heap,id),key=priority(value),index=record.index;if(index>=0)queued(heap,id,index);
 if(f(record.priority)===key)return;
 record.priority=key;if(index<0)return;
 if(index>0&&key<f(recordAt(heap,heap.entries[(index-1)>>1]).priority))nativeRouteHeapSiftUp(heap,index);else nativeRouteHeapSiftDown(heap,index);
}
// 005621e0; JS array growth replaces native allocation, not queue ordering.
export function nativeRouteHeapInsert(heap,id,value){
 heapState(heap);const record=recordAt(heap,id),key=priority(value);if(record.index>=0)throw Error('Original route heap record is already queued');
 heap.entries.push(id);record.priority=key;record.index=heap.entries.length-1;nativeRouteHeapSiftUp(heap,record.index);
}
