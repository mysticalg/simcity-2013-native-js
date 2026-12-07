const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b);
const call=(providers,key,...args)=>{if(typeof providers?.[key]!=='function')throw Error('Original car queue consumer required: '+key);return providers[key](...args);};

// Complete 0071da90. This is route-cache validity, not an age predicate.
// Classification 9 wins even if that same row has encoded path -1.
export function nativeCarHasUsableRoute(actor){
 if(!Array.isArray(actor?.rows)||actor.rows.length!==12||actor.rows.some(row=>!Array.isArray(row)||row.length!==3||!Number.isInteger(row[0])||row[0]<-32768||row[0]>32767||!row.slice(1).every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error('Original car route-cache rows required');
 for(const row of actor.rows){if(row[1]===9)return true;if(row[0]===-1)return false;}return true;
}

// Complete 0072e2c0 over actual actor/common/reservation owners. The native
// hash lookup returns a four-byte ID prefix before its actor; providers here
// expose the actor body. +164 uses its FRONT extent +16c, not rear extent +170.
export function nativePrepareCarQueueRecord(state,record,path,direction,providers){
 if(!signed(record?.agentId)||![0,1].includes(direction)||!signed(path)||typeof providers?.getActor!=='function')throw Error('Original car queue record required');
 const actor=providers.getActor(record.agentId);if(actor===null){record.agentId=-1;return;}
 if(!word(actor?.flags)||!['currentSpeed','attribute34','inverse38','field16c'].every(key=>finite(actor[key]))||!signed(actor.resourceBudget)||!Array.isArray(actor.reservations)||!finite(state?.delta)||state.delta<0||!finite(state.distance2a4))throw Error('Original car queue actor and step required');
 const common=call(providers,'getCommon',record.agentId);
 if(!finite(common?.maxSpeed)||!signed(common.start)||!signed(common.end))throw Error('Original car common route state required');
 const speed=f(actor.currentSpeed),delta=f(state.delta),next=Math.min(add(mul(f(actor.attribute34),delta),speed),f(common.maxSpeed));
 actor.field164=add(add(add(mul(mul(mul(f(actor.inverse38),speed),speed),.5),mul(delta,next)),f(state.distance2a4)),f(actor.field16c));
 if(actor.reservations.length){
  if(actor.resourceBudget>0){
   const reservation=actor.reservations[0];if(!word(reservation?.key)||!signed(reservation.encodedPath)||!signed(reservation.amount))throw Error('Original car route reservation required');
   const counter=call(providers,'reservationCounter',reservation.key,reservation.encodedPath);
   if(counter!==null){
    const capacity=call(providers,'reservationLimit',reservation.key);
    if(!signed(counter?.amount)||!signed(capacity))throw Error('Original route reservation counter and capacity required');
    if(counter.amount<capacity){const room=(capacity-counter.amount)|0,amount=room<actor.resourceBudget?room:actor.resourceBudget;counter.amount=(counter.amount+amount)|0;reservation.amount=(reservation.amount+amount)|0;actor.resourceBudget=(actor.resourceBudget-amount)|0;}
   }
  }
 }else if(!(actor.flags&((1<<10)|(1<<9)|(1<<17)|(1<<25)|(1<<11)))&&((common.end-common.start)|0)>1){
  call(providers,'advanceDestination',common,actor,record,path,direction,true);
 }
 if(!(actor.flags&((1<<25)|(1<<11)))&&!nativeCarHasUsableRoute(actor)){
  const id=record.agentId;record.agentId=-1;
  const retired=call(providers,'tryRetire',id);if(typeof retired!=='boolean')throw Error('Original car retirement result required');
  if(!retired)call(providers,'requestRemoval',id);
 }
}
