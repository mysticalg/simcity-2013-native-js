import{nativePrepareStartingPedestrian}from'./pedestrian-actor-state.js';
import{nativeInitializePedestrianSinkFlag}from'./pedestrian-admission.js';
import{nativeInitializePedestrianDesiredSpeed}from'./pedestrian-source-notification.js';
import{nativeVehicleRouteRandomFraction}from'./vehicle-route-random.js';
import{nativePedestrianRoadSideSign}from'./pedestrian-road-side.js';
import{nativePedestrianUnitPathCurve}from'./pedestrian-unit-attachment.js';
import{nativePedestrianOrdinaryTuning}from'./pedestrian-tuning.js';
import{pedestrianActorInitialMotion,pedestrianActorSourceReference}from'./pedestrian-runtime.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const fromBits=n=>{const d=new DataView(new ArrayBuffer(4));d.setUint32(0,n,true);return d.getFloat32(0,true);},bits=n=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,n,true);return d.getUint32(0,true);};
//Complete83C8C0 transport-key profile discriminator. Worker8E375D1C/1E/1F
//really use ordinary0; the named special actor families are not coerced to0.
export function nativePedestrianMotionSubtype(identity){
 if(!word(identity))throw Error('Original pedestrian transport identity required');
 if(identity<0x70a77658){if(identity>0x70a77654)return 1;if(identity<0x563c65b3){if(identity>0x563c65af)return 1;if(identity===0x1e14b6c2)return 3;}else if(identity===0x66a03667)return 4;}
 else{if(identity===0x7a71b411)return 2;if(((identity+0x374218eb)>>>0)<3)return 3;}return 0;
}
//Complete5CB0C0. It samples a min/max RANGE from00E7AD80, not the per-ref
//center/variation hash used for base actor attributes.
export function nativePedestrianPublicScale(minimum,maximum,roadRandom){
 if(![minimum,maximum].every(finite))throw Error('Original pedestrian scale range required');minimum=f(minimum);maximum=f(maximum);const value=nativeVehicleRouteRandomFraction(roadRandom)*(maximum-minimum)+minimum;return value<maximum?(minimum<=value?value:minimum):maximum;
}
//Complete represented7421C0 initialization for ordinary profile0, joining
//the genuine base reset, sink flag, scale, subtype, original side producer,
//manager20word clamp and desired-speed RNG. Special736980 profiles remain
//explicitly rejected by that source owner when actually reached.
export function nativeInitializePedestrianPublicActor(state,common,id,queueIndex,p){
 if(!(state?.actors instanceof Map)||!Array.isArray(state.shapes)||!signed(id)||id<0||!signed(queueIndex)||queueIndex<0||!signed(common?.entryIndex)||!signed(common.queueIdentity)||common.queueIdentity<0||!finite(common.maxSpeed)||typeof p?.entryIdentity!=='function')throw Error('Original public walker actor/common/entry ownership required');
 if(p.prepareActor!==undefined){if(typeof p.prepareActor!=='function')throw Error('Original walker base preparation owner required');p.prepareActor(id);}else nativePrepareStartingPedestrian(state,common,id,p);
 const actor=state.actors.get(id);if(!actor||!word(actor.flags))throw Error('Original public walker actor preparation required');
 if(common.entryIndex>=0){const reference=p.transactionReference(id);if(p.resolveTransactionReference(reference)===id){nativeInitializePedestrianSinkFlag(actor,common.sinkIndex,p);const shape=state.shapes[common.entryIndex];if(![shape?.field10,shape?.field14].every(finite))throw Error('Original public walker shape scale range required');actor.scale64=f(nativePedestrianPublicScale(shape.field10,shape.field14,state.roadRandom));actor.field68=nativePedestrianMotionSubtype(p.entryIdentity(common.entryIndex));}}
 const encoded=common.queueIdentity,path=encoded>>1,direction=encoded&1;actor.encodedPath88=encoded;actor.field8c=encoded;actor.field90=encoded;actor.queueIndex6c=queueIndex;
 const raw=state.primary?.[path]?.queues?.[direction]?.[queueIndex];if(!Array.isArray(raw)||raw.length!==5||!raw.every(word))throw Error('Actual inserted public walker record required');
 actor.field134=nativePedestrianRoadSideSign(state,path,direction,common.position,fromBits(raw[0]),actor.flags&0x5000000?{pathCurve:index=>nativePedestrianUnitPathCurve(state.roadGraph,index)}:{});
 const profile=state.numericProfiles?.[path];if(!Array.isArray(profile)||profile.length!==20||![profile[14],profile[15]].every(finite))throw Error('Actual current walker manager20word path clamp required');let parameter=fromBits(raw[0]);if(parameter<profile[14])parameter=profile[14];if(parameter>profile[15])parameter=profile[15];raw[0]=bits(parameter);
 actor.flags=(actor.flags&0xff00afff)>>>0;actor.field94=-1;actor.field13c=f(nativePedestrianOrdinaryTuning.clearance);nativeInitializePedestrianDesiredSpeed(actor,common.maxSpeed,state.roadRandom);
 actor.velocity78=f((direction===0?1:-1)*actor.maxSpeed144);actor.velocity7c=f(actor.velocity78*0);actor.acceleration70=f(pedestrianActorInitialMotion[0]);actor.acceleration74=f(pedestrianActorInitialMotion[1]);actor.flags=(actor.flags&0xfaffffff)>>>0;actor.field140=Math.max(1,f(nativePedestrianOrdinaryTuning.responseTime));actor.sourceReference=[...pedestrianActorSourceReference];return actor;
}
