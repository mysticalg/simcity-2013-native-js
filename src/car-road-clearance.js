import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeGraphConnectedPaths} from './graph-path-ring.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>n<<24>>24;
const view=new DataView(new ArrayBuffer(4)),fromBits=n=>{view.setUint32(0,n,true);return view.getFloat32(0,true);};
function rows(queue){const records=Array.isArray(queue)?queue:queue?.records;if(!Array.isArray(records)||records.length>100000||records.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)))throw Error('Original public-road queue storage required');return records;}
function actorFor(providers,id){if(typeof providers?.getActor!=='function')throw Error('Original road queue actor owner required');const actor=providers.getActor(id);if(!Array.isArray(actor?.laneBytes)||actor.laneBytes.length!==3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Original road queue actor lane bytes required');return actor;}
function request(id,lane,direction,value){if(!signed(id)||id<0||!signed(lane)||![0,1].includes(direction)||!finite(value))throw Error('Original road queue query required');}

// Complete 0072b890. Reverse scan and strict interval endpoints differ from
// the private-path blocker; bit22 excludes only actors still moving forward.
export function nativeCarFindRoadBlocker(queue,samples,id,lane,direction,start,end,providers){
 const records=rows(queue);request(id,lane,direction,start);if(!finite(end))throw Error('Original road blocker interval required');start=f(start);end=f(end);
 for(let index=records.length-1;index>=0;index--){
  const row=records[index],parameter=fromBits(row[0]);if(!finite(parameter))throw Error('Original road blocker parameter required');
  if(!(direction===0?start<parameter:parameter<start))continue;
  const other=row[4]|0;if(other<0||other===id)continue;const actor=actorFor(providers,other);
  if(byte(actor.laneBytes[2])!==lane&&byte(actor.laneBytes[0])!==lane)continue;
  if(!word(actor.flags))throw Error('Original road blocker flags required');
  if(actor.flags&(1<<22)){if(!finite(actor.currentSpeed))throw Error('Original crossing actor speed required');if(actor.currentSpeed>0)continue;}
  if(!finite(actor.field170))throw Error('Original road blocker rear extent required');
  const distance=f(nativeLaneDistanceAt(samples,parameter,direction)+f(actor.field170)),rear=distance<=0?direction:nativeLaneParameterAt(samples,distance,direction).parameter;
  const occupied=direction===0?(start<parameter&&parameter<=end)||(start<rear&&rear<=end):(parameter<start&&end<=parameter)||(rear<start&&end<=rear);
  if(occupied)return {agentId:other,parameter,extent:distance<0?f(f(actor.field170)-distance):f(actor.field170)};
 }
 return null;
}

// Complete 0072c660. The lane-mismatch early stop reads the first word AFTER
// the vector's active end in the original. Its backing-storage word is an
// explicit input; an absent word must not become an invented clear result.
export function nativeCarFindRoadReachBlocker(queue,samples,id,lane,direction,distance,fromSelf,providers){
 const records=rows(queue);request(id,lane,direction,distance);if(typeof fromSelf!=='boolean')throw Error('Original road reach mode required');distance=f(distance);
 let start=0;if(fromSelf){start=records.findIndex(row=>(row[4]|0)===id);if(start<0)return -1;}
 for(let index=start;index<records.length;index++){
  const row=records[index],other=row[4]|0;if(other<0||other===id)continue;const actor=actorFor(providers,other);
  if(byte(actor.laneBytes[2])!==lane&&byte(actor.laneBytes[0])!==lane){
   if(!word(queue.pastEndWord))throw Error('Original road queue past-end storage word required');
   if(fromBits(row[0])===fromBits(queue.pastEndWord))return -1;
   continue;
  }
  if(!finite(actor.field170)||!finite(actor.field164))throw Error('Original road reach extents required');
  const rear=f(nativeLaneDistanceAt(samples,fromBits(row[0]),direction)+f(actor.field170)),front=f(f(f(actor.field164)-f(actor.field170))+rear);
  if((!fromSelf||rear<=distance)&&distance<front)return other;
 }
 return -1;
}

// Complete 0072bc40. Crossing queues have a different search direction and
// compare their actor's NEXT cached path, then use its own transition samples.
export function nativeCarFindCrossingQueueBlocker(queue,targetPath,targetDirection,lane,distance,providers){
 const records=rows(queue);if(!Number.isInteger(targetPath)||targetPath<0||![0,1].includes(targetDirection)||!signed(lane)||!finite(distance))throw Error('Original crossing queue query required');
 const encoded=targetPath*2|targetDirection;distance=f(distance);
 for(const row of records){
  const other=row[4]|0;if(other<0)continue;const actor=actorFor(providers,other);
  if(byte(actor.laneBytes[2])!==lane&&byte(actor.laneBytes[0])!==lane)continue;
  const next=actor.rows?.[1]?.[0];if(!Number.isInteger(next)||next< -32768||next>32767)throw Error('Original crossing next route word required');if(next!==encoded)continue;
  if(!finite(actor.field178)||!finite(actor.field164))throw Error('Original crossing transition extent required');
  // x87 retains the addition through the comparison without a Float store.
  if(distance<=nativeLaneDistanceAt(actor.curveSamples,f(actor.field178),1)+f(actor.field164))return other;
 }
 return -1;
}

// Complete 006c72e0 over its actual node->connection-record owner. The rows
// normalize each 92-byte record's encoded path and raw kind fields only.
export function nativeCarNodeConnectionKind(owner,node,path){
 if(!(owner instanceof Map)||!signed(node)||!signed(path))throw Error('Original node connection owner required');
 const records=owner.get(node);if(records===undefined)return 3;if(!Array.isArray(records))throw Error('Original node connection records required');
 for(const row of records){if(!signed(row?.encodedPath)||!signed(row.kind))throw Error('Original node connection path/kind required');if((row.encodedPath>>1)===path)return row.kind;}return 3;
}

// Complete 0072e6d0 control: search behind the queried point through at most
// four incident paths. Preserve the native shared local budget across sibling
// recursion; only this invocation's initial subtraction updates its caller.
export function nativeCarCrossRoadBlocker(state,id,path,direction,lane,distance,remaining,fromSelf,providers){
 request(id,lane,direction,distance);if(!signed(path)||path<0||typeof fromSelf!=='boolean'||!finite(remaining?.value))throw Error('Original cross-road clearance query required');let visits=0;
 function search(path,direction,distance,budget,initial){
  if(++visits>100000)throw Error('Original cross-road clearance exceeds browser bound');
  const road=state?.primary?.[path];if(!road||!Array.isArray(road.queues)||road.queues.length!==2)throw Error('Original primary road clearance queues required');
  const occupied=nativeCarFindRoadReachBlocker(road.queues[direction],road.samples,id,lane,direction,distance,initial,providers);if(occupied!==-1)return occupied;
  const length=initial?f(distance):state.roadGraph?.pathLengths?.[path];if(!finite(length))throw Error('Original declared road length required');budget.value=f(f(budget.value)-f(length));if(budget.value<0)return -1;
  const node=state.roadGraph?.paths?.[path]?.nodes?.[direction];if(!signed(node))throw Error('Original clearance endpoint required');
  const connections=nativeGraphConnectedPaths(state.roadGraph,node,4),encoded=connections.encoded.slice(0,Math.min(connections.count,4));
  if(encoded.length>2){
   for(let index=0;index<encoded.length;index++){
    const next=encoded[index]>>1,inward=(~encoded[index])&1,crossing=state.secondary?.[next]?.queues?.[inward];
    const blocker=nativeCarFindCrossingQueueBlocker(crossing,path,direction,lane,distance,providers);if(blocker!==-1&&blocker!==id)return blocker;
    const kind=providers?.connectionKind?providers.connectionKind(node,next):nativeCarNodeConnectionKind(state.nodeConnections,node,next);if(!signed(kind))throw Error('Original clearance connection classification required');if(kind===3)encoded[index]=-1;
   }
  }
  const local={value:f(budget.value)};
  for(const entry of encoded){
   const next=entry>>1,inward=(~entry)&1;if(next===-1||next===path||inward!==direction)continue;
   const samples=state.primary?.[next]?.samples,length=samples?.[9];if(!finite(length))throw Error('Original cumulative road length required');
   const blocker=search(next,inward,f(f(length)+f(distance)),local,false);if(blocker!==-1)return blocker;
  }
  return -1;
 }
 return search(path,direction,f(distance),remaining,fromSelf);
}

// Consumed Boolean return of complete 0071f7f0; upper EAX condition-code bytes
// are not gameplay state. Bounds remain the owning path's original lane data.
export function nativeCarOutsideLaneInterval(state,path,direction,parameter,lane){
 if(!signed(path)||path<0||![0,1].includes(direction)||!finite(parameter)||!Number.isInteger(lane)||lane<0||lane>3)throw Error('Original lane interval query required');
 const row=state?.[path],minimum=row?.minimum?.[lane],maximum=row?.maximum?.[lane];if(!finite(minimum)||!finite(maximum))throw Error('Original lane interval bounds required');
 parameter=f(parameter);return direction===0?f(maximum)!==1&&f(maximum)<parameter:f(minimum)!==0&&parameter<f(minimum);
}
