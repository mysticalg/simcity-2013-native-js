import {nativePrepareCarActor} from './car-actor-preparation.js';
import {nativeInitializeCarSink} from './car-actor-initialization.js';
import {nativeVehicleRouteRandomFraction,nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
import {nativeInitializeCarRouteCache} from './car-route-cache.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=value=>Array.isArray(value)&&value.length===3&&value.every(finite),MAX=f(3.4028234663852886e38);
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original unit road-admission consumer required: '+key);return p[key](...args);};

// Complete 00729ed0: entry FROM a unit into a supplied directed public path.
// The original deliberately ignores 007294b0's Boolean, checking only cache
// row0's path word before enqueue. This differs from direct road spawning.
export function nativeAdmitCarFromUnit(state,common,id,path,direction,parameter,providers){
 if(!signed(id)||id<0||!Number.isInteger(path)||path<0||![0,1].includes(direction)||!finite(parameter)||!signed(common?.sinkIndex)||!Array.isArray(common.candidates)||common.candidates.length>100000||common.candidates.some(n=>!signed(n))||!providers)throw Error('Original unit road-admission state required');
 const actor=call(providers,'getActor',id);if(!actor)throw Error('Original unit road-admission actor required');
 if(providers.prepareActor!==undefined)call(providers,'prepareActor',id,-1);else nativePrepareCarActor(common,id,providers);
 let lastContext=null;
 for(const candidate of common.candidates){
  lastContext=call(providers,'contextForSink',candidate,true);if(!signed(lastContext?.capacity30))throw Error('Original unit road-admission sink context required');
  if(lastContext.capacity30<=0)continue;
  common.sinkIndex=candidate;
  if(providers.updateSink!==undefined)call(providers,'updateSink',actor,common,id);else nativeInitializeCarSink(actor,common,id,providers);
  break;
 }
 if(common.sinkIndex<0)return false;
 common.queueIdentity=-1;
 const styleIndex=state?.pathProfiles?.[path]?.styleIndex,style=state?.roadStyles?.[styleIndex];
 if(!signed(styleIndex)||styleIndex<0||!signed(style?.laneCount))throw Error('Original unit road-admission path style required');
 const reference=call(providers,'transactionReference',id),resolved=call(providers,'resolveTransactionReference',reference);if(!signed(resolved))throw Error('Original unit road-admission reference resolution required');
 let lane=0;
 if(resolved===id){
  if(style.laneCount>=1){
   // Keep the x87 value after the bias's Float store for the lane subtraction.
   const bias=nativeVehicleRouteRandomFraction(state.random)*0.10000000149011612+0.44999998807907104;
   actor.laneBias=f(bias);lane=f(style.laneCount-bias);
   if(lastContext===null)throw Error('Original retained candidate context required');lastContext.distance78=MAX;
  }else{
   if(!finite(style.variation))throw Error('Original unit road-admission lane variation required');
   const index=nativeVehicleRouteRandomInteger(state.random,style.laneCount>>>0),variation=f(style.variation),lower=f(1-variation),fraction=nativeVehicleRouteRandomFraction(state.random);
   lane=f(index+(fraction*((variation+1)-lower)+lower)*.5);
  }
 }
 const record={previousParameter:f(parameter),nextParameter:f(parameter),previousLane:lane,nextLane:lane,agentId:id};
 if(providers.initializeRoute!==undefined)call(providers,'initializeRoute',actor,common,record,path,direction,1);else nativeInitializeCarRouteCache(state,actor,common,record,path,direction,1,providers);
 const first=actor.rows?.[0]?.[0];if(!Number.isInteger(first)||first< -32768||first>32767)throw Error('Original initialized unit-entry route-cache word required');
 if(first===-1)return false;
 call(providers,'enqueue',actor,record,path,direction);common.queueIdentity=path*2|direction;
 const unitIndex=call(providers,'transactionUnitIndex',id,16);if(!signed(unitIndex))throw Error('Original admitted source reference required');
 if(unitIndex>=0){
  const unit=call(providers,'visualUnitForIndex',unitIndex);
  if(unit!==null){
   const sink=call(providers,'sinkForIndex',common.sinkIndex);if(!word(sink?.identity))throw Error('Original admitted source sink required');
   const pose=call(providers,'consumeSpawnPose',unit,sink.identity);if(pose===undefined)throw Error('Original admitted optional spawn result required');
   if(pose!==null){
    if(!vector(pose.position)||!vector(providers.spawnPoseSentinel)||!word(actor.flags))throw Error('Original admitted source pose and sentinel required');
    if(!pose.position.every((n,i)=>f(n)===f(providers.spawnPoseSentinel[i]))){actor.flags=(actor.flags|2)>>>0;common.position=pose.position.map(f);}
   }
  }
 }
 return true;
}
