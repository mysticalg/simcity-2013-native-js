import{nativePrepareStartingPedestrian}from'./pedestrian-actor-state.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
//Shared83c850's actual Boolean-byte copy, not the car-specific71e650 sink
//configuration. The authored byte is preserved rather than normalized to1.
export function nativeInitializePedestrianSinkFlag(actor,sinkIndex,providers){
 if(!actor||!signed(sinkIndex)||typeof providers?.sinkForIndex!=='function')throw Error('Original pedestrian sink flag owner required');
 const sink=providers.sinkForIndex(sinkIndex);if(!sink||!(sink.properties===null||typeof sink.properties?.get==='function'))throw Error('Original pedestrian sink definition/properties required');
 const row=sink.properties?.get(0x0f111376)??null;let value=0;
 if(row!==null){if(!Number.isInteger(row.type))throw Error('Original sink Boolean property type required');if(row.type===1){if(!Number.isInteger(row.flags)||row.flags<0||row.flags>0xffff)throw Error('Original sink Boolean storage flags required');value=row.flags&0x30?row.value?.[0]:row.value;if(typeof value==='boolean')value=Number(value);if(!Number.isInteger(value)||value<0||value>255)throw Error('Original sink Boolean byte required');}}
 actor.flag5c=value;
}
//Complete745fc0 derived+ec pending admission. Source geometry83cac0 and
//fallback83c570 remain real registered owners. No road/unit, accepted result
//or scene registration is generated when one of those consumers is missing.
export function nativeAdmitQueuedPedestrian(state,common,id,sourceUnit,providers){
 if(!(state?.actors instanceof Map)||!Array.isArray(state.entries)||!word(state.activeCount)||!signed(common?.entryIndex)||!signed(common.sinkIndex)||!signed(id)||id<0||!signed(sourceUnit)||!providers||['attachToSource','fallbackAdmission','requestRemoval'].some(key=>typeof providers[key]!=='function'))throw Error('Original pedestrian pending admission state and source/fallback owners required');
 if(providers.prepareActor!==undefined&&typeof providers.prepareActor!=='function'||providers.initializeSinkFlag!==undefined&&typeof providers.initializeSinkFlag!=='function')throw Error('Original pedestrian admission initialization owner required');
 if(providers.prepareActor)providers.prepareActor(id);else nativePrepareStartingPedestrian(state,common,id,providers);
 let admitted=false;
 if(sourceUnit!==-1){admitted=providers.attachToSource(id,sourceUnit,-1,1,true,true);if(typeof admitted!=='boolean')throw Error('Original pedestrian source attachment result required');}
 if(!admitted){admitted=providers.fallbackAdmission(id,false);if(typeof admitted!=='boolean')throw Error('Original pedestrian fallback admission result required');}
 if(admitted&&common.entryIndex>=0){
  const row=state.entries[common.entryIndex],actor=state.actors.get(id);
  if(!actor||!word(row?.count)||!Array.isArray(row.ids)||row.ids.length>=100000)throw Error('Original pedestrian actor and per-appearance registration list required');
  state.activeCount=(state.activeCount+1)>>>0;row.count=(row.count+1)>>>0;row.ids.push(id);
  if(providers.initializeSinkFlag)providers.initializeSinkFlag(actor,common.sinkIndex);else nativeInitializePedestrianSinkFlag(actor,common.sinkIndex,providers);
  return {admitted:true};
 }
 providers.requestRemoval(id);return {admitted:false};
}
