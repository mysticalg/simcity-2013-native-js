const bound=new WeakMap(),raw=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0xffffffff;
const word=value=>{if(!raw(value))throw Error('Original car path word required');return value<<16>>16;};
// These interfaces name the same native storage differently. Canonical saved
// state owns field58 and the twelve raw cache rows; views must never introduce
// a second copy that can diverge during driveway/road transitions or reload.
export function nativeBindCarActorViews(actor){
 if(bound.has(actor))return actor;
 if(!actor||!raw(actor.field58)||!Array.isArray(actor.rows)||actor.rows.length!==12||actor.rows.some(row=>!Array.isArray(row)||row.length!==3))throw Error('Canonical car actor routing storage required');
 const route=Array(12);
 for(let index=0;index<12;index++)Object.defineProperty(route,index,{enumerable:true,get:()=>actor.rows[index][0],set:value=>{actor.rows[index][0]=word(value);}});
 Object.defineProperty(route,'length',{writable:false});
 Object.defineProperties(actor,{
  candidateIndex58:{configurable:true,get(){return this.field58|0;},set(value){if(!raw(value))throw Error('Original car candidate index required');this.field58=value|0;}},
  sourceWaitPath9c:{configurable:true,get(){return this.rows[0][0];},set(value){this.rows[0][0]=word(value);}},
  cachedRoute:{configurable:true,get:()=>route},
  cachedPath:{configurable:true,get(){return this.rows[1][0];},set(value){this.rows[1][0]=word(value);}},
  routeDataPresent:{configurable:true,get(){if(!Array.isArray(this.reservations))throw Error('Original car reservation storage required');return this.reservations.length!==0;}},
 });
 // These motion/handoff names also refer to existing native slots. Keep
 // raw saved actor storage canonical across reset, curve completion and pose.
 for(const [name,key]of [['acceleration','attribute34'],['angle194','field194'],['angle1a4','field1a4'],['entryParameter','field17c']])Object.defineProperty(actor,name,{configurable:true,get(){return this[key];},set(value){if(!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw Error('Original finite car motion slot required');this[key]=Math.fround(value);}});
 for(const [name,index]of [['lanePrevious',0],['laneTarget',1],['lane',2]])Object.defineProperty(actor,name,{configurable:true,get(){return this.laneBytes[index]<<24>>24;},set(value){if(!Number.isInteger(value)||value< -128||value>127)throw Error('Original signed car lane byte required');this.laneBytes[index]=value&255;}});
 bound.set(actor,route);return actor;
}
