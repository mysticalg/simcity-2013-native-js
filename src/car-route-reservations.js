import {nativeLaneDistanceAt} from './lane-distance.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original car reservation consumer required: '+key);return p[key](...args);};
function actorState(actor){if(!signed(actor?.resourceBudget)||!Array.isArray(actor.reservations)||actor.reservations.length>100000)throw Error('Original car reservation budget/vector required');}
function recordState(record){if(!word(record?.key)||!signed(record.encodedPath)||!signed(record.amount))throw Error('Original car reservation record required');}

// Complete 00724b30. A registered candidate is Float parameter then uint key;
// the actual native hash map is keyed by that key alone, not by road/lane.
export function nativeCarMatchReservationCandidate(state,actor,record,start,end,direction,allowBoth,opposite,output,providers){
 if(!word(actor?.flags)||!byte(actor.controlByte)||!finite(record?.parameter)||!word(record.key)||![start,end].every(finite)||![0,1].includes(direction)||typeof allowBoth!=='boolean'||typeof opposite!=='boolean'||!output||typeof output!=='object'||typeof state?.leftHandTraffic!=='boolean')throw Error('Original reservation candidate query required');
 const parameter=f(record.parameter);start=f(start);end=f(end);
 if(direction===0?(parameter<start||end<parameter):(start<parameter||parameter<end))return false;
 const target=call(providers,'reservationTarget',record.key);if(!signed(target?.capacity))throw Error('Original registered target capacity required');if(target.capacity===0)return false;
 const counter=call(providers,'reservationCounter',record.key);if(counter===null)return false;
 if(!byte(counter?.directionByte)||!signed(counter.amount))throw Error('Original reservation counter/direction required');
 const side=state.leftHandTraffic?(counter.directionByte===0?1:0):counter.directionByte<<24>>24;
 if(actor.controlByte&4){if(side!==direction&&(!opposite||direction!==0)){actor.controlByte|=1;return false;}}
 else if(!(actor.flags&0x400)&&!allowBoth&&side!==direction)return false;
 if(counter.amount>=target.capacity)return false;output.key=record.key;output.parameter=parameter;return true;
}

// Complete 00726cc0. Directional registry scans and opposite-side comparisons
// precede reservation writes. The count gate is separate from vector length,
// matching the original twenty-byte registry record.
export function nativeCarReserveOnRoad(state,context,actor,path,direction,start,end,reserve,providers){
 actorState(actor);if(!signed(path)||path<0||![0,1].includes(direction)||![start,end].every(finite)||typeof reserve!=='boolean')throw Error('Original road reservation query required');
 if(actor.resourceBudget===0)return -1;
 const flags=state?.pathStates?.[path]?.flags;if(!byte(flags)||!word(state.identity30))throw Error('Original reservation road flags required');
 const allowBoth=!!(flags&2)||state.identity30===0xcad37bd0,opposite=!!(flags&8),best={key:0xffffffff,parameter:-1};let selectedDirection=direction;
 function registry(side){const row=context?.directional?.[side]?.[path];if(!signed(row?.count)||!Array.isArray(row.records)||row.records.length>100000)throw Error('Original directional destination registry required');return row;}
 const primary=registry(direction);
 function scan(row,output){
  if(row.count<=0)return false;
  for(let index=direction===0?0:row.records.length-1;direction===0?index<row.records.length:index>=0;index+=direction===0?1:-1){
   const matched=providers?.matchCandidate?call(providers,'matchCandidate',actor,row.records[index],f(start),f(end),direction,allowBoth,opposite,output):nativeCarMatchReservationCandidate(state,actor,row.records[index],start,end,direction,allowBoth,opposite,output,providers);
   if(typeof matched!=='boolean'||!word(output.key)||!finite(output.parameter))throw Error('Original reservation candidate result required');if(matched)return true;
  }
  return false;
 }
 if(primary.count>0||allowBoth||opposite){
  if(direction===0)best.parameter=MAX;
  scan(primary,best);
  if(allowBoth||opposite){const secondary=registry(direction^1),other={key:0xffffffff,parameter:-1};if(scan(secondary,other)&&(direction===0?other.parameter<best.parameter:best.parameter<other.parameter)){best.key=other.key;best.parameter=other.parameter;selectedDirection=direction^1;}}
  if(best.parameter===MAX)best.parameter=-1;
 }
 if(reserve&&best.parameter!==-1&&best.key!==0xffffffff){
  const counter=call(providers,'reservationCounter',best.key);
  if(counter!==null){
   if(!signed(counter?.amount))throw Error('Original selected reservation counter required');let amount=1;
   if(actor.resourceBudget!==1){const target=call(providers,'reservationTarget',best.key);if(!signed(target?.capacity))throw Error('Original selected target capacity required');amount=Math.min((target.capacity-counter.amount)|0,actor.resourceBudget);}
   counter.amount=(counter.amount+amount)|0;actor.resourceBudget=(actor.resourceBudget-amount)|0;actor.reservations.push({key:best.key,encodedPath:path*2|selectedDirection,amount});
  }
 }
 return f(best.parameter);
}

// Complete 00727b80. This is the route-cache enterPath callback's reservation
// acquisition, not a pose write. It records distance to the first match and
// preserves native direction cleanup, refunds and context refresh ordering.
export function nativeCarAcquireRouteReservations(state,actor,common,id,parameter,path,direction,providers){
 actorState(actor);if(!signed(path)||path< -1||![0,1].includes(direction)||!signed(id)||id<0||!finite(parameter))throw Error('Original route reservation entry required');
 if(path===-1||actor.reservations.length||actor.resourceBudget===0)return;
 const length=actor.curveSamples?.[9];if(!(length===null||finite(length))||!finite(actor.field16c)||!byte(actor.controlByte)||!signed(common?.sinkIndex))throw Error('Original route reservation geometry/sink required');
 // 727b80 reads +158 even before the first curve-sample owner writes it.
 // Its value is only accumulated into +1a0, never used by a predicate here.
 // Preserve an explicit unknown through that arithmetic. In real outbound
 // admission, release removes these reservations and entry17's first planning
 // overwrites +1a0 with MAX before reading it. Other consumers still reject
 // unknown values at actual reads; null must never coerce to numeric zero.
 const context=call(providers,'contextForSink',common.sinkIndex,true);let distance=length===null?null:f(f(length)-f(actor.field16c)),found=false,any=false,visits=0;parameter=f(parameter);
 while(true){
  if(++visits>100000)throw Error('Original route reservation search exceeds browser bound');
  const result=providers?.reserveOnRoad?call(providers,'reserveOnRoad',context,actor,path,direction,parameter,direction^1,true):nativeCarReserveOnRoad(state,context,actor,path,direction,parameter,direction^1,true,providers);if(!finite(result))throw Error('Original finite road reservation result required');
  if(!found&&result!==-1){found=true;const delta=nativeLaneDistanceAt(state.primary?.[path]?.samples,result,direction)-nativeLaneDistanceAt(state.primary?.[path]?.samples,parameter,direction);distance=distance===null?null:f(delta+distance);}
  if(result!==-1){any=true;continue;}
  if(!found){const delta=nativeLaneDistanceAt(state.primary?.[path]?.samples,direction^1,direction)-nativeLaneDistanceAt(state.primary?.[path]?.samples,parameter,direction);distance=distance===null?null:f(delta+distance);}
  path=nativeGraphNextAuthoredPath(state.roadGraph,path,direction^1);parameter=direction;if(path===-1||actor.resourceBudget<1)break;
 }
 if(any){
  if(actor.controlByte&128){
   let even=false,odd=false;for(const record of actor.reservations){recordState(record);if(record.encodedPath&1)odd=true;else even=true;}
   if(even&&odd){for(let index=0;index<actor.reservations.length;){const record=actor.reservations[index];if(!(record.encodedPath&1)){index++;continue;}const counter=call(providers,'reservationCounter',record.key);if(counter!==null){if(!signed(counter?.amount))throw Error('Original reservation refund counter required');counter.amount=Math.max(0,(counter.amount-record.amount)|0);}actor.resourceBudget=(actor.resourceBudget+record.amount)|0;actor.reservations.splice(index,1);}}
  }
  const first=actor.reservations[0];if(!first)throw Error('Original acquired reservation ownership missing');recordState(first);
  const counter=call(providers,'reservationCounter',first.key);if(counter!==null&&actor.resourceBudget===0){context.searching105=1;call(providers,'refreshContext',context);call(providers,'sweepContext',context,1000);context.searching105=0;}
 }
 actor.field1a0=distance;
}
