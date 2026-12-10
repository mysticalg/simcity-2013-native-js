import {nativeAdvanceOrdinaryPedestrianRecord} from './pedestrian-route-integration.js';

const f=Math.fround;
const finite=value=>Number.isFinite(value)&&Number.isFinite(f(value));
const add=(left,right)=>f(left+right);
const subtract=(left,right)=>f(left-right);
const multiply=(left,right)=>f(left*right);
const divide=(left,right)=>f(left/right);
const EPSILON=2**-16;

// Complete 0073a950, including the previous-parameter span and lateral clamp.
// 0074c9d0 uses these displacements to preserve time left at a path endpoint.
function endpointDisplacement(record,endpoint){
 const along=subtract(endpoint,record.previousParameter);
 const span=Math.abs(subtract(record.nextParameter,record.previousParameter));
 let lateral=span>EPSILON
  ?add(multiply(divide(Math.abs(along),span),subtract(record.nextLane,record.previousLane)),record.previousLane)
  :f(record.nextLane);
 lateral=Math.max(0,Math.min(1,lateral));
 return [along,subtract(lateral,record.previousLane)];
}

// Complete 0074c9d0 for the ordinary 73d130/73ad40 cursor branch. Actual
// attached private walkers select this numeric owner through 73ea30/74e060.
// Their steering/force owner must have already written the actor velocities.
export function nativeIntegratePedestrianMode3(actor,record,path,direction,delta,owners){
 if(!Number.isInteger(record?.agentId)||record.agentId< -0x80000000||record.agentId>0x7fffffff)
  throw Error('Original mode3 pedestrian queue identity required');
 if(record.agentId<0)return 0;
 const {length,width,profile,boundary,publicOverrun,commitPublicPose}=owners??{};
 if(![delta,length,width,actor?.velocity78,actor?.velocity7c].every(finite)||delta<0||
    typeof boundary!=='function')throw Error('Original mode3 pedestrian path, motion and boundary owners required');
 delta=f(delta);
 const pathLength=f(length),pathWidth=f(width);
 const travel=multiply(actor.velocity78,delta),lateralTravel=multiply(actor.velocity7c,delta);
 const increments=[Math.abs(travel)>EPSILON&&pathLength>EPSILON?divide(travel,pathLength):0,
  Math.abs(lateralTravel)>EPSILON&&pathWidth>EPSILON?divide(lateralTravel,pathWidth):0];
 nativeAdvanceOrdinaryPedestrianRecord(actor,record,path,direction,increments,profile);
 let endpoint;
 if(actor.flags&0x5000000)endpoint=direction^1;
 else{
  if(!Array.isArray(profile)||profile.length!==20||!profile.slice(14).every(finite))
   throw Error('Original mode3 public pedestrian profile required');
  endpoint=f(profile[14+(direction^1)]);
 }
 let remaining=0;
 const handled=boundary(record,path,direction);
 if(typeof handled!=='boolean')throw Error('Original mode3 pedestrian boundary result required');
 const crossed=direction?record.nextParameter<endpoint:record.nextParameter>endpoint;
 if(!handled&&crossed){
  actor.field12c=1;
  const speedSquared=add(multiply(actor.velocity78,actor.velocity78),multiply(actor.velocity7c,actor.velocity7c));
  if(speedSquared>EPSILON){
   const [along,lateral]=endpointDisplacement(record,endpoint);
   record.previousLane=add(record.previousLane,lateral);
   record.nextLane=record.previousLane;
   const x=multiply(along,pathLength),y=multiply(lateral,pathWidth);
   const distance=f(Math.sqrt(add(multiply(y,y),multiply(x,x))));
   record.previousParameter=endpoint;
   record.nextParameter=endpoint;
   let spent=0;
   if(distance>EPSILON){spent=divide(distance,f(Math.sqrt(speedSquared)));if(spent<EPSILON)spent=0;}
   remaining=subtract(delta,spent);
   if(remaining<0)remaining=0;
  }
  if(remaining>=delta)remaining=0;
  if(!(actor.flags&0x5000000)){
   if(typeof publicOverrun!=='function')throw Error('Original mode3 public overrun owner required');
   publicOverrun(remaining);
   if(!(actor.flags&0xff5000)){
    if(typeof commitPublicPose!=='function')throw Error('Original mode3 public pose owner required');
    commitPublicPose(remaining);
   }
  }
 }
 return record.agentId<0?0:remaining;
}
