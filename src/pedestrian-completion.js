const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original pedestrian completion consumer required: '+key);return p[key](...args);};
//73E9E0→73DD20 only unlinks/frees the actual actor hash entry and invalidates
//its pointer lookup cache. JS Map owns that allocation; no Vehicle reservation
//or speculative graphics callback belongs to this walker destruction.
export function nativeDestroyPedestrianActor(state,id){
 if(!(state?.actors instanceof Map)||!signed(id)||id<0)throw Error('Original pedestrian actor storage required');return state.actors.delete(id);
}
//7433C0. Nonnegative stop-target membership and public crossing ownership
//retain their genuine service branches. Ordinary private actors skip both.
export function nativeClearPedestrianPublicState(state,actor,id,p){
 if(!word(actor?.flags)||!signed(actor.field150))throw Error('Original pedestrian special-state ownership required');
 if(actor.field150>=0)call(p,'removeTargetMembership',actor,id);
 if(actor.flags&0xf00000){
  const threshold=p?.crossingReleaseThreshold;if(!Number.isFinite(actor.fieldbc)||!Number.isFinite(threshold))throw Error('Original E01288 pedestrian crossing-release threshold required');
  if(Math.fround(actor.fieldbc)>=Math.fround(threshold)){
   const path=actor.encodedPath88>>1,graph=state.roadGraph;if(!Array.isArray(graph?.pathSlots))throw Error('Original pedestrian crossing graph lifetimes required');
   if(path>=0&&path<graph.pathSlots.length&&!(graph.pathSlots[path]&1))call(p,'releasePedestrianCrossing',actor.field94,path);
  }
 }
 let removed=false;
 if(actor.flags&0xff0000){
  const records=state.special?.[actor.field94]?.records;if(!Array.isArray(records)||!signed(actor.queueIndex6c)||actor.queueIndex6c<0||!Array.isArray(records[actor.queueIndex6c])||records[actor.queueIndex6c].length!==5)throw Error('Original pedestrian special crossing queue required');
  records[actor.queueIndex6c][4]=0xffffffff;removed=true;
 }
 actor.flags=(actor.flags&0xff00afff)>>>0;return removed;
}
//7434D0's actor-specific cleanup, followed by complete shared83C600 primary
//queue scan. Public table lengths remain their original constructor/observer
//owner; an absent table is never replaced by inferred graph-sized empties.
export function nativeRemovePublicPedestrianQueue(state,id,queueIdentity,p){
 if(!signed(id)||id<0||!signed(queueIdentity))throw Error('Original public pedestrian queue identity required');
 const actor=state.actors.get(id);if(actor&&nativeClearPedestrianPublicState(state,actor,id,p))return true;
 if(id>=state.commonCount())return false;const common=state.handler.records.get(id);if(!common||common.sinkIndex<0||queueIdentity<0)return false;
 if(!Array.isArray(state.primary))throw Error('Original initialized public pedestrian queue owner required');
 const path=queueIdentity>>1;if(path>=state.primary.length)return false;
 const records=state.primary[path]?.queues?.[queueIdentity&1];if(!Array.isArray(records))throw Error('Original directional public pedestrian queue required');
 for(const row of records){if(!Array.isArray(row)||row.length!==5)throw Error('Original five-word public pedestrian record required');if((row[4]|0)===id){row[4]=0xffffffff;return true;}}
 return false;
}
