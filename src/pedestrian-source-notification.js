import{nativeVehicleRouteRandomFraction}from'./vehicle-route-random.js';
import{pedestrianActorInitialMotion}from'./pedestrian-runtime.js';
import{nativePedestrianOrdinaryTuning}from'./pedestrian-tuning.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const mul=(a,b)=>f(f(a)*f(b)),add=(a,b)=>f(f(a)+f(b)),sub=(a,b)=>f(f(a)-f(b));
//736980's actual ordinary field130=0/subtype68=0 branch. The E7AD80 road
//RNG is distinct from scene/core chance RNGs and must have a real owner.
//Other original profile tables are not replaced with the ordinary range.
export function nativeInitializePedestrianDesiredSpeed(actor,baseSpeed,roadRandom,tuning=nativePedestrianOrdinaryTuning){
 if(!word(actor?.flags)||actor.field130!==0||actor.field68!==0||!finite(baseSpeed)||!Array.isArray(tuning?.speedRange)||tuning.speedRange.length!==2||!tuning.speedRange.every(finite))throw Error('Original ordinary pedestrian speed profile and actor required');
 const fraction=f(nativeVehicleRouteRandomFraction(roadRandom)),[minimum,maximum]=tuning.speedRange.map(f);actor.flags=(actor.flags|0x101)>>>0;actor.maxSpeed144=mul(add(mul(sub(maximum,minimum),fraction),minimum),baseSpeed);return actor.maxSpeed144;
}
//Complete73e380+120 notification for its supported ordinary speed profile.
//It runs after real840a20/749950 source geometry, before742420 attached pose.
export function nativeNotifyPedestrianSourceAttached(state,common,id,sourceUnit,providers,tuning=nativePedestrianOrdinaryTuning){
 if(!(state?.actors instanceof Map)||!Number.isInteger(id)||id<0||id>0x7fffffff)throw Error('Original pedestrian source notification actor ownership required');
 const actor=state.actors.get(id);if(!actor)return false;
 if(!Number.isInteger(common?.queueIdentity)||common.queueIdentity<0||common.queueIdentity>0x7fffffff||!finite(common.maxSpeed)||!Number.isInteger(sourceUnit)||sourceUnit< -1||sourceUnit>0x7fffffff||typeof providers?.unitReference!=='function'||![tuning?.clearance,tuning?.responseTime].every(finite))throw Error('Original pedestrian attached common/source reference required');
 actor.field90=common.queueIdentity;actor.encodedPath88=common.queueIdentity;actor.field8c=common.queueIdentity;actor.field134=1;actor.field13c=f(tuning.clearance);
 nativeInitializePedestrianDesiredSpeed(actor,common.maxSpeed,state.roadRandom,tuning);
 const direction=common.queueIdentity&1,sign=direction===0?1:-1;actor.velocity78=mul(sign,actor.maxSpeed144);actor.velocity7c=mul(actor.velocity78,0);actor.acceleration70=f(pedestrianActorInitialMotion[0]);actor.acceleration74=f(pedestrianActorInitialMotion[1]);actor.flags=(actor.flags|((direction!==0?0x3000000:0)+0x1000000))>>>0;actor.field140=Math.max(1,f(tuning.responseTime));
 const reference=providers.unitReference(sourceUnit);if(!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Original current attached unit lifetime pair required');actor.sourceReference=reference.slice();return true;
}
