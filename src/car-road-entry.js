import {nativeCarSpawnDirection} from './car-spawn-direction.js';
import {nativeCarFindViableRoad} from './car-viable-road.js';
import {nativeCarOrdinaryRoadDirection} from './car-road-direction.js';
import {nativePrepareCarActor} from './car-actor-preparation.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeVehicleRouteRandomFraction,nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
const required=['getActor','contextForSink','nearestRoad','curve','transactionReference','resolveTransactionReference','initializeRoute','enqueue'];

// 0071da20 retains an x87 value after its Float32 lower-bound store.
// Its RNG is the initialized 01037954 instance, not road-choice 00e7ad80.
function variedValue(center,variation,random){
 center=f(center);variation=f(variation);
 const lower=f(center-variation),fraction=nativeVehicleRouteRandomFraction(random);
 return lower+((center+variation)-lower)*fraction;
}

// Complete 0072a870. Viable-context search, ordinary directed costs, actor
// preparation, route-cache initialization and scene-aware insertion are
// required consumers. This connects them in native order; absent consumers
// never become a successful journey or a decorative queue entry.
export function nativeInitializeCarRoadEntry(state,common,id,spawn,providers){
 if(!state||!Array.isArray(state.pathProfiles)||!Array.isArray(state.roadStyles)||!Array.isArray(state.pathFlags)||state.pathFlags.length!==state.pathProfiles.length||!finite(state.nearestRadius)||state.nearestRadius<0||typeof state.leftHandTraffic!=='boolean'||!signed(common?.sinkIndex)||!vector(common.position)||!vector(common.direction)||!signed(id)||id<0||typeof spawn!=='boolean'||!providers||required.some(key=>typeof providers[key]!=='function'))throw Error('Original car road-entry state and consumers required');
 if(providers.findViableRoad!==undefined&&typeof providers.findViableRoad!=='function')throw Error('Original viable-road consumer required');
 if(providers.ordinaryDirection!==undefined&&typeof providers.ordinaryDirection!=='function')throw Error('Original ordinary-direction consumer required');
 if(providers.prepareActor!==undefined&&typeof providers.prepareActor!=='function')throw Error('Original actor-preparation consumer required');
 const actor=providers.getActor(id);
 if(!actor||!finite(actor.laneBias)||!Array.isArray(actor.laneBytes)||actor.laneBytes.length!==3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Original road-entry car actor required');
 let hit=providers.findViableRoad?providers.findViableRoad(actor,common):nativeCarFindViableRoad(state,actor,common,providers);
 if(hit===null){
  const context=providers.contextForSink(common.sinkIndex,true);
  hit=providers.nearestRoad(common.position,state.nearestRadius,context);
  if(hit===null)return false;
 }
 const path=hit?.segmentIndex,parameter=f(hit?.parameter);
 if(!Number.isInteger(path)||path<0||path>=state.pathProfiles.length||!finite(parameter))throw Error('Original road-entry curve hit required');
 const context=providers.contextForSink(common.sinkIndex,true),profile=state.pathProfiles[path],styleIndex=profile?.styleIndex;
 if(!signed(styleIndex))throw Error('Original path profile style identity required');
 if(styleIndex<0||styleIndex>=state.roadStyles.length)return false;
 const style=state.roadStyles[styleIndex],pathFlags=state.pathFlags[path];
 if(!signed(style?.laneCount)||!finite(style.variation)||!Number.isInteger(pathFlags)||pathFlags<0||pathFlags>255)throw Error('Original road style and path flags required');
 let direction=spawn?nativeCarSpawnDirection(providers.curve(path),parameter,common.position,state.leftHandTraffic):providers.ordinaryDirection?providers.ordinaryDirection(context,id,path,parameter):nativeCarOrdinaryRoadDirection(state,common,id,path,parameter,context,providers);
 if(![0,1].includes(direction))throw Error('Original admitted road direction required');
 if(providers.prepareActor)providers.prepareActor(id,-1);else nativePrepareCarActor(common,id,providers);
 const reference=providers.transactionReference(id),resolved=providers.resolveTransactionReference(reference);
 if(!signed(resolved))throw Error('Original road-entry reference resolution required');
 let lane=0;
 if(resolved===id){
  if(style.laneCount>=1){
   const bias=f(variedValue(0,f(.05),state.random)+.5);actor.laneBias=bias;
   lane=f(f((pathFlags&8)&&spawn&&direction===1?1:style.laneCount)-bias);
   // 0072aa6b reloads the sink context saved at +0x28 (after PUSH EBP),
   // not the actor. The +0x78 distance reset belongs to that context.
   context.distance78=f(3.4028234663852886e38);
  }else{
   const index=nativeVehicleRouteRandomInteger(state.random,style.laneCount>>>0);
   lane=f(index+variedValue(1,style.variation,state.random)*.5);
  }
 }
 if(pathFlags&8)direction=0;
 const sample=nativeVehicleCurvePoseSample(providers.curve(path),parameter);
 for(let axis=0;axis<3;axis++){common.position[axis]=sample.position[axis];common.direction[axis]=direction===1?f(sample.direction[axis]*-1):sample.direction[axis];}
 common.queueIdentity=path*2|direction;
 const record={previousParameter:parameter,nextParameter:parameter,previousLane:lane,nextLane:lane,agentId:id};
 const initialized=providers.initializeRoute(actor,common,record,path,direction,1);
 if(typeof initialized!=='boolean')throw Error('Original road-entry route initialization result required');
 // Native failure preserves the new common pose, identity, RNG and bias.
 if(!initialized)return false;
 providers.enqueue(actor,record,path,direction);
 const laneByte=Math.floor(lane)&255;
 actor.laneBytes.fill(laneByte);
 return true;
}
