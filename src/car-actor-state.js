import {nativeBindCarActorViews} from './car-actor-views.js';
const f=Math.fround,uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const bits=n=>{const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,n,true);return view.getUint32(0,true);};
const MAX=f(3.4028234663852886e38);

// Complete 006b6b40. The two release operations belong to real route owners;
// an attached route may not be silently cleared without their side effects.
export function nativeResetCarRouteState(state,origin,providers){
 if(!Array.isArray(state?.words)||state.words.length!==14||!state.words.every(uint)||!Array.isArray(origin)||origin.length!==3||!origin.every(finite))throw Error('Original route state and reset origin required');
 if(state.words[0]!==0xffffffff){
  if(!providers||typeof providers.detachRouteState!=='function'||typeof providers.notifyRouteStateRelease!=='function')throw Error('Original route release consumers required');
  providers.detachRouteState(state,0,0);
  providers.notifyRouteStateRelease(state,true);
 }
 state.words.splice(0,14,0xffffffff,0,0,0,0,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0,0,...origin.map(bits));
}

// Complete 00725790 (Vehicle's base-reset virtual). It deliberately leaves
// +3c, the curve and the cache's two trailing bytes untouched. Source-reference
// and route-origin globals remain explicit initialized-runtime inputs.
export function nativeResetCarActor(actor,defaults,providers){
 if(!actor||!Array.isArray(actor.rows)||actor.rows.length!==12||actor.rows.some(row=>!Array.isArray(row)||row.length!==3||!Number.isInteger(row[0])||row[0]<-32768||row[0]>32767||!row.slice(1).every(n=>Number.isInteger(n)&&n>=0&&n<=255))||!Array.isArray(actor.reservations)||!Array.isArray(defaults?.sourceReference)||defaults.sourceReference.length!==2||!defaults.sourceReference.every(uint)||!Array.isArray(defaults.routeOrigin)||defaults.routeOrigin.length!==3||!defaults.routeOrigin.every(finite)||!Array.isArray(actor.routeState?.words)||actor.routeState.words.length!==14||!actor.routeState.words.every(uint))throw Error('Original allocated car actor and runtime reset defaults required');
 if(actor.routeState.words[0]!==0xffffffff&&(!providers||typeof providers.detachRouteState!=='function'||typeof providers.notifyRouteStateRelease!=='function'))throw Error('Original route release consumers required');
 Object.assign(actor,{attribute34:0,attribute38:0,flags:0,target44:-1,sourceDefinition48:-1,sourceReference:[...defaults.sourceReference],sourceInstance54:-1,field58:0,flag5c:0,backupEntry60:-1});
 nativeResetCarRouteState(actor.routeState,defaults.routeOrigin,providers);
 for(const row of actor.rows)row[0]=-1;
 actor.reservations.length=0;
 Object.assign(actor,{stopCountdown:5,field188:MAX,field18c:MAX,field190:MAX,
  currentSpeed:0,targetSpeed:0,field164:0,speedChange:0,field194:0,field16c:0,field170:0,stopDistance174:0,field178:0,field17c:0,stoppedTime:0,field198:0,laneBias:.5,
  field1a4:0,field1a8:0,field1ac:0,field1b0:0,field1b4:0,field1b8:0,field1a0:-1,field1bc:1,field1c0:-1,field1c8:-1,field1ca:-1,connectionType1cc:0,field1ce:0,
  laneBytes:[0,0,0],field1d3:0,resourceBudget:1,controlByte:8});
 return nativeBindCarActorViews(actor);
}

// Complete represented payload of 00725fa0, not the reset virtual above.
// In particular route word10 starts at Float(-1), field1a0 starts at 1,
// and constructor route-origin globals differ from the reset origin. Native
// leaves curve/sample/inverse/cache-byte storage unwritten: preserve the
// caller's allocation contents. Dynamic JS arrays own reservation capacity.
export function nativeConstructCarActor(actor,defaults){
 if(!actor||!Array.isArray(actor.rows)||actor.rows.length!==12||actor.rows.some(row=>!Array.isArray(row)||row.length!==3||!Number.isInteger(row[1])||row[1]<0||row[1]>255||!Number.isInteger(row[2])||row[2]<0||row[2]>255)||!Array.isArray(actor.reservations)||!Array.isArray(actor.routeState?.words)||actor.routeState.words.length!==14||!Array.isArray(defaults?.sourceReference)||defaults.sourceReference.length!==2||!defaults.sourceReference.every(uint)||!Array.isArray(defaults.routeOrigin)||defaults.routeOrigin.length!==3||!defaults.routeOrigin.every(finite))throw Error('Original car constructor allocation and globals required');
 Object.assign(actor,{attribute34:0,attribute38:0,flags:0,target44:-1,sourceDefinition48:-1,sourceReference:[...defaults.sourceReference],sourceInstance54:-1,field58:0,flag5c:0,backupEntry60:-1});
 actor.routeState.words.splice(0,14,0xffffffff,0,0,0,0,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0,0xbf800000,...defaults.routeOrigin.map(bits));
 for(const row of actor.rows)row[0]=-1;actor.reservations.length=0;
 Object.assign(actor,{stopCountdown:5,field188:MAX,field18c:MAX,field190:MAX,currentSpeed:0,targetSpeed:0,field164:0,speedChange:0,field194:0,field16c:0,field170:0,stopDistance174:0,field178:0,field17c:0,stoppedTime:0,field198:0,laneBias:.5,field1a4:0,field1a8:0,field1ac:0,field1b0:0,field1b4:0,field1b8:0,field1a0:1,field1bc:1,field1c0:-1,field1c8:-1,field1ca:-1,connectionType1cc:0,field1ce:0,laneBytes:[0,0,0],field1d3:0,resourceBudget:1,controlByte:8});
 return nativeBindCarActorViews(actor);
}
