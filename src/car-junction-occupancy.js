const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function change(manager,node,path,increment){
 if(!(manager?.nodes instanceof Map)||!signed(node)||!signed(path))throw Error('Original junction occupancy owner required');
 const record=manager.nodes.get(node);if(record===undefined)return;
 if(!Array.isArray(record.records))throw Error('Original incident occupancy records required');
 for(let i=0;i<record.records.length;i++){
  if((record.records[i].encoded>>1)!==path)continue;
  const counts=record.controlCounts?.[i];if(!Array.isArray(counts)||counts.length!==3||!counts.every(word))throw Error('Original incident occupancy count owner required');
  //006C5520 increments the first match.006C5560 keeps searching past a
  //zero count and clamps signed underflow after decrementing a match.
  if(increment){counts[1]=(counts[1]+1)>>>0;return;}
  if(counts[1]!==0){const next=(counts[1]-1)|0;counts[1]=next<0?0:next;return;}
 }
}
function nodeFor(state,encoded,start){
 if(!Number.isInteger(encoded)||encoded< -32768||encoded>32767||encoded<0)throw Error('Original junction occupancy path word required');
 const path=encoded>>1,node=state?.roadGraph?.paths?.[path]?.nodes?.[(encoded&1)^(start?0:1)];if(!signed(node))throw Error('Original junction occupancy endpoint required');return{path,node};
}
//Complete00720E00→006C77E0→006C5520. Both saved route words name the
//actual incident counters at index1; there is no new trip or reservation.
export function nativeCarAcquireJunctionOccupancy(state,actor,manager){
 if(!Array.isArray(actor?.rows)||actor.rows.length!==12)throw Error('Original junction occupancy cache required');
 actor.field1c8=actor.rows[0][0];let point=nodeFor(state,actor.field1c8,false);change(manager,point.node,point.path,true);
 actor.field1ca=actor.rows[1][0];point=nodeFor(state,actor.field1ca,true);change(manager,point.node,point.path,true);
}
//Complete00720E90→006C7830→006C5560. Saved words clear even if their
//original path has since been retired; only still-allocated paths release.
export function nativeCarReleaseJunctionOccupancy(state,actor,manager){
 if(!word(actor?.flags)||!Array.isArray(state?.roadGraph?.pathSlots))throw Error('Original released junction ownership required');
 actor.flags=(actor.flags&0xffffbfff)>>>0;
 for(const[key,start]of[['field1c8',false],['field1ca',true]]){
  const encoded=actor[key];if(!Number.isInteger(encoded)||encoded< -32768||encoded>32767)throw Error('Original saved junction path word required');
  actor[key]=-1;const path=encoded>>1;if(path<0||path>=state.roadGraph.pathSlots.length)continue;
  const slot=state.roadGraph.pathSlots[path];if(!word(slot))throw Error('Original junction path lifetime required');if(slot&1)continue;
  const point=nodeFor(state,encoded,start);change(manager,point.node,point.path,false);
 }
}
