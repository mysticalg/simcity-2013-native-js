const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),EPS=2**-16;
function valid(actor,record,path,direction){if(!word(actor?.flags)||!signed(actor.field134)||!signed(actor.field130)||actor.field130===2||!signed(path)||path<0||![0,1].includes(direction)||!['previousParameter','nextParameter','previousLane','nextLane'].every(key=>finite(record?.[key]))||!signed(record.agentId))throw Error('Original ordinary pedestrian actor and canonical queue record required');}
//Complete73d130 with73ad40 for its ordinary (non-bouncing field130!=2)
//branch. Public profiles retain the real20-word owner: endpoint parameters
//14..15 and direction/side advance limits16..19, never inferred [0,1].
function publicProfile(profile){if(!Array.isArray(profile)||profile.length!==20||!profile.slice(14).every(finite))throw Error('Original20-word public pedestrian route profile required');return profile;}
export function nativeAdvanceOrdinaryPedestrianRecord(actor,record,path,direction,increments,profile){
 valid(actor,record,path,direction);if(!Array.isArray(increments)||increments.length!==2||!increments.every(finite))throw Error('Original pedestrian cursor increments required');
 const previous=f(record.previousParameter),delta=f(increments[0]);let parameter;
 if(actor.flags&0x5000000){if(direction)parameter=Math.min(add(previous,delta),1);else if(delta<0)parameter=previous>0?Math.max(add(previous,delta),0):previous;else parameter=add(previous,delta);}
 else{
  publicProfile(profile);const limit=f(profile[16+direction*2+Number(actor.field134!==(direction?-1:1))]);parameter=direction?Math.min(add(previous,delta),limit):Math.max(add(previous,delta),limit);
 }
 const lateral=add(f(record.previousLane),f(increments[1]));record.nextParameter=parameter;if(!(actor.flags&0x60000000))record.nextLane=lateral<0?0:lateral>1?1:lateral;return record;
}
//Complete ordinary74cc90 numeric progression. The actual736af0 boundary
//dispatch and public overrun consumers remain mandatory source interfaces;
//there is no accepted-route default or invented endpoint transition.
export function nativeIntegrateOrdinaryPedestrian(actor,record,path,direction,delta,{length,width,profile,boundary,publicOverrun,commitPublicPose}={}){
 valid(actor,record,path,direction);if(!finite(delta)||delta<0||![length,width,actor.velocity78,actor.velocity7c].every(finite)||typeof boundary!=='function')throw Error('Original pedestrian time/path/boundary owners required');
 delta=f(delta);length=f(length);width=f(width);const dx=mul(actor.velocity78,delta),dy=mul(actor.velocity7c,delta),increments=[Math.abs(dx)>EPS&&length>EPS?div(dx,length):0,Math.abs(dy)>EPS&&width>EPS?div(dy,width):0];
 nativeAdvanceOrdinaryPedestrianRecord(actor,record,path,direction,increments,profile);
 let endpoint;
 if(actor.flags&0x5000000)endpoint=direction^1;
 else{publicProfile(profile);endpoint=f(profile[14+(direction^1)]);}
 let remaining=0;const handled=boundary(record,path,direction);if(typeof handled!=='boolean')throw Error('Original pedestrian boundary predicate required');
 if(!handled&&(direction?record.nextParameter<endpoint:record.nextParameter>endpoint)){
  actor.field12c=1;const speedSquared=add(mul(actor.velocity78,actor.velocity78),mul(actor.velocity7c,actor.velocity7c));
  if(speedSquared>EPS){const span=Math.abs(sub(record.nextParameter,record.previousParameter)),distance=sub(endpoint,record.previousParameter);let lateral=span>EPS?add(mul(div(Math.abs(distance),span),sub(record.nextLane,record.previousLane)),record.previousLane):f(record.nextLane);lateral=lateral<0?0:lateral>1?1:lateral;
   const laneDelta=sub(lateral,record.previousLane),nextLane=add(record.previousLane,laneDelta),along=mul(distance,length),across=mul(laneDelta,width),travel=f(Math.sqrt(add(mul(across,across),mul(along,along))));record.previousParameter=endpoint;record.nextParameter=endpoint;record.previousLane=nextLane;record.nextLane=nextLane;
   let spent=0;if(travel>EPS){spent=div(travel,f(Math.sqrt(speedSquared)));if(spent<EPS)spent=0;}remaining=sub(delta,spent);if(remaining<0)remaining=0;
  }
  if(remaining>=delta)remaining=0;
  if(!(actor.flags&0x65000000)){if(typeof publicOverrun!=='function'||typeof commitPublicPose!=='function')throw Error('Original public pedestrian overrun/pose consumers required');publicOverrun(remaining);commitPublicPose(remaining);}
 }
 return record.agentId<0?0:remaining;
}
