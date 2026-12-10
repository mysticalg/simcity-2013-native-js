const f=Math.fround,MAX=f(3.4028234663852886e38),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original candidate advance consumer required: '+key);return p[key](...args);};
function cost(context,path,direction){const value=context?.routeState?.costRecords?.[direction]?.[path]?.value;if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original candidate directional cost required');return f(value);}
// Complete0071ec50. This selects a sink by existing cost tables; it neither
// generates a route nor turns an unavailable context into a reachable one.
export function nativeAdvanceCarCandidate(state,actor,path,direction,common,p){
 if(!signed(path)||path<0||![0,1].includes(direction)||!Array.isArray(common?.candidates)||common.candidates.length>100000||!common.candidates.every(n=>signed(n)&&n>=0)||!signed(common.entryIndex)||!signed(actor?.candidateIndex58))throw Error('Original candidate list/cache state required');
 if(!common.candidates.length)return;
 const competition=state.shapes?.[common.entryIndex]?.competition38;if(!Number.isInteger(competition)||competition<0||competition>255)throw Error('Original candidate competition byte required');
 for(let index=0;index<common.candidates.length;index++){
  const candidate=common.candidates[index],context=call(p,'contextForSink',candidate,true);if(context===null)continue;
  if(cost(context,path,direction)===MAX&&(competition===0||actor.candidateIndex58<=index)){
   context.searching105=1;call(p,'refreshContext',context);call(p,'sweepContext',context,1000);context.searching105=0;
  }
  if(cost(context,path,direction)!==MAX&&(competition===0||actor.candidateIndex58<=index)){common.sinkIndex=candidate;if(competition!==0)actor.candidateIndex58=index;return;}
 }
}
