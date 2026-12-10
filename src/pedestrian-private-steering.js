import {nativeVehicleRouteRandomFraction} from './vehicle-route-random.js';
import {nativeInitializePedestrianDesiredSpeed} from './pedestrian-source-notification.js';
import {nativePedestrianSteeringAcceleration} from './pedestrian-steering.js';
import {pedestrianActorInitialMotion} from './pedestrian-runtime.js';
import {nativePedestrianOrdinaryTuning} from './pedestrian-tuning.js';
import {pedestrianStopProbability,pedestrianLateralJitterScale} from './city-transport-runtime.js';

export const nativePedestrianPrivateSteeringTuning=Object.freeze({
 ...nativePedestrianOrdinaryTuning,
 defaultStopProbability:pedestrianStopProbability,
 lateralJitterScale:pedestrianLateralJitterScale,
});

const f=Math.fround;
const finite=value=>Number.isFinite(value)&&Number.isFinite(f(value));
const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const signed=value=>Number.isInteger(value)&&value>=-0x80000000&&value<=0x7fffffff;
const add=(left,right)=>f(left+right);
const subtract=(left,right)=>f(left-right);
const multiply=(left,right)=>f(left*right);
const divide=(left,right)=>f(left/right);

function refreshNeeded(common,actor,roadRandom,tuning){
 const elapsed=subtract(common.elapsed,actor.field14c);
 const [minimum,maximum]=tuning.changeTimingRange.map(f);
 if(elapsed<=minimum)return false;
 if(elapsed>=maximum)return true;
 // 736cd0 retains the threshold in x87 until comparison with Float elapsed.
 const random=nativeVehicleRouteRandomFraction(roadRandom);
 return minimum+random*(maximum-minimum)<elapsed;
}

function refreshProfile(common,actor,record,owners,tuning){
 const {roadRandom,lateralRandom,currentRecord}=owners;
 let stopped=false;
 if(!(actor.flags&0x60ff5000)){
  const current=currentRecord(actor);
  if(current===null||f(current.previousParameter)>=0&&f(current.previousParameter)<=1){
   stopped=nativeVehicleRouteRandomFraction(roadRandom)<f(tuning.defaultStopProbability);
   if(stopped){actor.flags=(actor.flags&0xfffffffe)>>>0;actor.maxSpeed144=0;}
  }
 }
 if(!stopped)nativeInitializePedestrianDesiredSpeed(actor,common.maxSpeed,roadRandom,tuning);
 const previous=f(record.previousLane),random=nativeVehicleRouteRandomFraction(lateralRandom);
 // 745a10 stores the x87 ranged result to Float before the SSE scale/add.
 const ranged=f(random*((1-previous)-(-previous))+(-previous));
 const lateral=add(multiply(f(tuning.lateralJitterScale),ranged),previous);
 record.previousLane=record.nextLane=Math.max(0,Math.min(1,lateral));
 actor.field14c=f(common.elapsed);
}

// Complete 749260 ->748780(mode3) ->746c60 ->73a430 for ordinary private
// field130=0/subtype68=0, without an active stop target. This source branch
// constructs forces from actual direction, desired speed and motion state.
// It does not invoke the public crowd/neighbor force functions.
// Timed refresh runs original736cd0/745a10, including both distinct RNGs.
export function nativePrepareOrdinaryPrivatePedestrianSteering(common,actor,record,delta,mode,owners){
 if(!finite(delta))throw Error('Original private pedestrian steering delta required');
 delta=f(delta);
 if(delta<2**-16)return;
 const tuning=owners?.tuning??nativePedestrianPrivateSteeringTuning;
 if(mode!==3||!word(actor?.flags)||!(actor.flags&0x5000000)||actor.field130!==0||actor.field68!==0||
    !signed(actor.field150)||actor.field150>=0||!signed(actor.encodedPath88)||
    ![common?.elapsed,common?.maxSpeed,actor.field14c,actor.field140,actor.maxSpeed144,
     actor.velocity78,actor.velocity7c,record?.previousParameter,record?.previousLane].every(finite)||
    actor.field140<=0||!Array.isArray(tuning?.changeTimingRange)||tuning.changeTimingRange.length!==2||
    !tuning.changeTimingRange.every(finite)||!Array.isArray(tuning.speedRange)||tuning.speedRange.length!==2||
    !tuning.speedRange.every(finite)||![tuning.minimumInterval,tuning.defaultStopProbability,tuning.lateralJitterScale].every(finite)||
    tuning.minimumInterval<=0||!word(owners.roadRandom?.word)||owners.roadRandom.word===0||
    !word(owners.lateralRandom?.word)||owners.lateralRandom.word===0||owners.roadRandom===owners.lateralRandom||
    typeof owners.currentRecord!=='function')throw Error('Original ordinary private steering, distinct random owners and captured tuning required');
 let desired=pedestrianActorInitialMotion.slice();
 if(!(actor.flags&0x60ff0000)){
  if(refreshNeeded(common,actor,owners.roadRandom,tuning))refreshProfile(common,actor,record,owners,tuning);
  const interval=Math.max(multiply(delta,2),f(tuning.minimumInterval));
  const response=divide(actor.field140,interval);
  if(actor.flags&1){
   const direction=actor.flags&0xf00000?0:actor.encodedPath88&1;
   const speed=f(actor.maxSpeed144);
   desired=[multiply(subtract(multiply(direction===0?1:-1,speed),f(actor.velocity78)),response),
    multiply(subtract(multiply(speed,0),f(actor.velocity7c)),response)];
  }else{
   const braking=f(-response);
   desired=[multiply(braking,f(actor.velocity78)),multiply(f(actor.velocity7c),braking)];
  }
 }
 // 748780 accumulates its returned force into the captured initial vector.
 desired=desired.map((value,index)=>add(pedestrianActorInitialMotion[index],value));
 const acceleration=nativePedestrianSteeringAcceleration(actor,desired);
 actor.acceleration70=f(acceleration[0]);
 actor.acceleration74=f(acceleration[1]);
}
