import{nativeInitializeTransportActorAttributes}from'./car-actor-initialization.js';
import{pedestrianActorSourceReference,pedestrianActorInitialMotion,pedestrianSceneZeroReference}from'./pedestrian-runtime.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=(v,count,predicate)=>Array.isArray(v)&&v.length===count&&v.every(predicate);
export const nativePedestrianActorDefaults=Object.freeze({sourceReference:pedestrianActorSourceReference,motion:pedestrianActorInitialMotion,zeroReference:pedestrianSceneZeroReference});
function initialize(actor,defaults){
 if(!actor||typeof actor!=='object'||!vector(defaults?.sourceReference,2,word)||!vector(defaults.motion,2,finite)||!vector(defaults.zeroReference,3,finite))throw Error('Original pedestrian actor storage and runtime defaults required');
 const motion=defaults.motion.map(f),zero=defaults.zeroReference.map(f);
 Object.assign(actor,{attribute34:0,attribute38:0,flags:0,target44:-1,sourceDefinition48:-1,sourceReference:[...defaults.sourceReference],sourceInstance54:-1,field58:0,flag5c:0,backupEntry60:-1,scale64:1,field68:0,queueIndex6c:-1,
  acceleration70:motion[0],acceleration74:motion[1],velocity78:motion[0],velocity7c:motion[1],field80:-1,field84:-1,encodedPath88:-1,field8c:-1,field90:-1,field94:-1,
  vector98:zero.slice(),fielda4:0,vectora8:zero.slice(),fieldb4:0,fieldb8:0,fieldbc:0,fieldc0:-1,vectorc4:zero.slice(),vectord0:zero.slice(),
  vector10c:motion.slice(),vector114:motion.slice(),vector11c:motion.slice(),vector124:motion.slice(),field12c:0,field130:0,field134:0,field138:0,field13c:0,field140:1,maxSpeed144:0,field148:0,field14c:0,field150:-1,field154:0,field158:-1});
 return actor;
}
// Complete represented737560 payload. Native pointers/vtable words are not
// gameplay fields. Inverse38(+3c) and curveDC(+dc..108) are left unwritten;
// allocation must not manufacture zeros for their later native producers.
export function nativeConstructPedestrianActor(actor,defaults=nativePedestrianActorDefaults){return initialize(actor,defaults);}
// Complete73b4a0 over defined logical fields. Its temporary path record has
// no initialized curveDC bytes;7377e0 copies those indeterminate stack bytes.
// Browser state records that absence by removing the old curve, never by
// persisting a guessed native stack value or retaining an old valid curve.
export function nativeResetPedestrianActor(actor,defaults=nativePedestrianActorDefaults){initialize(actor,defaults);delete actor.curveDC;return actor;}

//742ef0/73e320/741850/73e4b0/73deb0: a JS Map replaces the native hash node
// allocation. Transaction identity and lifetime remain with the real core;
// no actor is allocated until that transaction's actual handler starts.
export function nativeGetOrCreatePedestrianActor(state,id,defaults=nativePedestrianActorDefaults){
 if(!(state?.actors instanceof Map)||!Number.isInteger(id)||id<0||id>0x7fffffff)throw Error('Original pedestrian actor table and identity required');
 if(!state.actors.has(id)){if(state.actors.size>=100000)throw Error('Pedestrian actor storage exceeds browser guard');state.actors.set(id,nativeConstructPedestrianActor({},defaults));}
 return state.actors.get(id);
}
// Complete derived+88 preparation742ef0.83c760 is genuinely shared with
// cars; its base-reset virtual now reaches the actual pedestrian73b4a0.
export function nativePrepareStartingPedestrian(state,common,id,providers){
 nativeGetOrCreatePedestrianActor(state,id);
 return nativeInitializeTransportActorAttributes(common,id,{...providers,getBaseActor:value=>state.actors.get(value),resetBaseActor:actor=>nativeResetPedestrianActor(actor)});
}
