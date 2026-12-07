const f=Math.fround,MAX=f(3.4028234663852886e38),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
const required=['contextForSink','nearestRoad','refreshContext','allowEmptySink','sweepContext','directionalCosts'];

// Complete 0071edb0. This is context viability, not nearest-building trip
// selection. Costs and sink definitions belong to the actual route owner.
export function nativeCarFindViableRoad(state,actor,common,providers,output){
 if(!state||!Array.isArray(state.shapes)||!finite(state.nearestRadius)||state.nearestRadius<0||!signed(actor?.candidateIndex58)||!Array.isArray(common?.candidates)||common.candidates.length>100000||!common.candidates.every(n=>signed(n)&&n>=0)||!signed(common.sinkIndex)||!vector(common.position)||!signed(common.entryIndex)||common.entryIndex<0||common.entryIndex>=state.shapes.length||!providers||required.some(key=>typeof providers[key]!=='function'))throw Error('Original car candidate contexts and viability consumers required');
 const competition=state.shapes[common.entryIndex]?.competition38;
 if(!Number.isInteger(competition)||competition<0||competition>255)throw Error('Original transport shape competition byte required');
 for(const [index,candidate]of common.candidates.entries()){
  const context=providers.contextForSink(candidate,true);if(context===null)continue;
  if(!context||typeof context!=='object')throw Error('Original candidate route context required');
  const hit=providers.nearestRoad(common.position,state.nearestRadius,context);if(hit===null)continue;
  if(!Number.isInteger(hit?.segmentIndex)||hit.segmentIndex<0||!Number.isFinite(hit.parameter))throw Error('Original candidate nearest-curve result required');
  // The native nearest-curve call writes its output pointers before the
  // context/capacity/cost gates. Rejected hits still leave these outputs.
  if(output!==undefined){if(!output||typeof output!=='object')throw Error('Original nearest-road output storage required');output.segmentIndex=hit.segmentIndex;output.parameter=f(hit.parameter);}
  context.searching105=1;providers.refreshContext(context);
  if(!signed(context.capacity30))throw Error('Original refreshed candidate capacity required');
  let override=false;
  if(context.capacity30===0){
   override=providers.allowEmptySink(candidate);
   if(typeof override!=='boolean')throw Error('Original Boolean empty-sink property required');
   // Source deliberately leaves +105 set on this rejected zero-capacity path.
   if(!override)continue;
  }
  providers.sweepContext(context,2000);context.searching105=0;
  if(!override){
   const costs=providers.directionalCosts(context,hit.segmentIndex);
   if(!Array.isArray(costs)||costs.length!==2||!costs.every(n=>typeof n==='number'))throw Error('Original directional path costs required');
   if(!(f(costs[0])<MAX||f(costs[1])<MAX))continue;
  }
  if(competition!==0&&index<actor.candidateIndex58)continue;
  common.sinkIndex=candidate;if(competition!==0)actor.candidateIndex58=index;
  return hit;
 }
 return null;
}
