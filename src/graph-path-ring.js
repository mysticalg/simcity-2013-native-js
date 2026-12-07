const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
function pathRecord(graph,path){const row=graph?.paths?.[path];if(!Array.isArray(graph?.paths)||!integer(path,0,0x3fffffff)||!row||!list(row.ringNext)||row.ringNext.length!==2)throw Error('Missing original graph path ring');return row;}
function nextAt(graph,path,direction){const encoded=pathRecord(graph,path).ringNext[direction];if(!integer(encoded,0,0x7fffffff))throw Error('Invalid original graph ring link');return encoded;}
// Complete 0060a0e0. Counts the full ring while writing at most capacity values.
// Native termination compares path identity, not the complete encoded endpoint.
export function nativeGraphPathRing(graph,path,direction,flipByte,capacity){
 if(![0,1].includes(direction)||!integer(flipByte,0,255)||!integer(capacity,-0x80000000,0x7fffffff))throw Error('Invalid original ring request');
 let next=nextAt(graph,path,direction),count=0;const encoded=[],seen=new Set();
 while((next>>1)!==path){
  if(seen.has(next))throw Error('Original graph ring does not return to its starting path');seen.add(next);
  const nextPath=next>>1,nextDirection=next&1;
  if(count<capacity)encoded.push(nextPath*2|(flipByte===0?nextDirection:nextDirection^1));
  next=nextAt(graph,nextPath,nextDirection);count++;
 }
 return {count,encoded};
}
// Complete 0060a2a0. A negative first entry is an empty node. Capacity limits
// writes, not the returned incident-path count; traversal order is preserved.
export function nativeGraphConnectedPaths(graph,node,capacity){
 if(!list(graph?.nodeFirstEncoded)||!integer(node,0,graph.nodeFirstEncoded.length-1)||!integer(capacity,-0x80000000,0x7fffffff))throw Error('Invalid original graph node request');
 const first=graph.nodeFirstEncoded[node];if(!integer(first,-0x80000000,0x7fffffff))throw Error('Invalid original graph first path');
 if(first<0)return {count:0,encoded:[]};
 const following=nativeGraphPathRing(graph,first>>1,first&1,0,capacity>0?capacity-1:capacity);
 return {count:following.count+1,encoded:capacity>0?[first,...following.encoded]:following.encoded};
}
// Complete 0060b2c0. A continuation requires exactly one other incident path
// AND the same metadata record, not just the same connection kind.
export function nativeGraphNextAuthoredPath(graph,path,direction){
 const ring=nativeGraphPathRing(graph,path,direction,1,1);if(ring.count!==1)return -1;
 const next=ring.encoded[0]>>1,a=pathRecord(graph,path).nodeRecord,b=pathRecord(graph,next).nodeRecord;
 if(!integer(a,-0x80000000,0x7fffffff)||!integer(b,-0x80000000,0x7fffffff))throw Error('Original authored path metadata required');
 return a===b?next:-1;
}
