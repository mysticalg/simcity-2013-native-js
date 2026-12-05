const f=Math.fround,integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
const SCALE=f(.1);
// 00721f40 over the original context pool's explicit logical order. A JS array
// replaces native four-record deque blocks; registration order is not guessed.
export function nativeVehicleRotateContext(contexts,cursor){
 if(!Array.isArray(contexts)||contexts.length>100000||!integer(cursor,0,0x7ffffffe))throw Error('Original ordered route context pool and cursor required');
 cursor++;if(cursor>=contexts.length)cursor=0;
 return {cursor,context:contexts.length===0?null:contexts[cursor]};
}
// Complete 007210b0 over explicit original profile, queue and congestion fields.
// Context rotation and configuration interfaces remain required providers.
export function nativeVehiclePrepareRouting(state,providers){
 if(!state||!Array.isArray(state.profiles)||state.profiles.length>100000||!list(state.pathLengths)||!list(state.styleLaneCounts)||!list(state.excludedKinds)||state.excludedKinds.length!==8||Array.from(state.excludedKinds).some(n=>!integer(n,0,0xffffffff))||!integer(state.contextCursor,0,0xffffffff)||!integer(state.fallbackBudget,0,0xffffffff)||!Array.isArray(state.pathWeights)||state.pathWeights.length!==2||!Array.isArray(state.congestion)||state.congestion.length!==2)throw Error('Original vehicle routing preparation state required');
 const count=state.profiles.length;
 if(state.pathLengths.length!==count||state.pathWeights.some(rows=>!list(rows)||rows.length!==count)||state.congestion.some(rows=>!Array.isArray(rows)||rows.length!==count))throw Error('Original vehicle routing preparation sizes do not match');
 for(let path=0;path<count;path++){
  const profile=state.profiles[path],length=state.pathLengths[path];
  if(!Number.isFinite(length)||!Number.isFinite(f(length))||length<0||!profile||!integer(profile.style,-1,state.styleLaneCounts.length-1)||!Array.isArray(profile.queueCounts)||profile.queueCounts.length!==2||profile.queueCounts.some(n=>!integer(n,0,107374182)))throw Error('Invalid original vehicle routing profile');
  if(profile.style!==-1&&!integer(state.styleLaneCounts[profile.style],0,0x7fffffff))throw Error('Invalid original style lane count');
  for(let side=0;side<2;side++){const row=state.congestion[side][path];if(!row||!Number.isFinite(row.ratio)||!Number.isFinite(f(row.ratio))||!integer(row.contextIndex,0,0xffffffff)||!integer(row.dirty,0,255))throw Error('Invalid original vehicle congestion record');}
 }
 if(!providers||['getConfiguration','getProperty','nextContext'].some(key=>typeof providers[key]!=='function'))throw Error('Original routing preparation providers required');
 const coefficients=[1,2,3];
 for(const[index,key]of[0x0f068668,0x0f068704,0x0f068708].entries()){
  const configuration=providers.getConfiguration();if(configuration===null)continue;
  if(configuration===undefined)throw Error('Original configuration interface required');const property=providers.getProperty(configuration,key);if(property===null)continue;
  if(!property||!integer(property.type,0,65535))throw Error('Invalid original congestion property');if(property.type!==13)continue;
  if(!Number.isFinite(property.value)||!Number.isFinite(f(property.value)))throw Error('Invalid original congestion Float');coefficients[index]=f(property.value);
 }
 state.prepareBudget=0;const cursor=providers.nextContext(state.contextCursor);if(!integer(cursor,0,0xffffffff))throw Error('Original next context index required');
 for(let path=0;path<count;path++){
  const profile=state.profiles[path],length=f(state.pathLengths[path]);
  for(let side=0;side<2;side++){
   const row=state.congestion[side][path];let coefficient=1;
   if(profile.style!==-1){
    let capacity=f(f(length*SCALE)*f(state.styleLaneCounts[profile.style]));if(!Number.isFinite(capacity))throw Error('Original vehicle capacity exceeds verified finite Float range');
    if(profile.style>=256||!(state.excludedKinds[profile.style>>>5]&(1<<(profile.style&31))))state.prepareBudget=(state.prepareBudget+(Math.trunc(capacity)>>>0))>>>0;
    if(capacity===0)capacity=1;const ratio=f(f(profile.queueCounts[side])/capacity),previous=f(row.ratio),delta=f(ratio-previous);
    coefficient=ratio>.75?coefficients[2]:ratio>.5?coefficients[1]:ratio>.25?coefficients[0]:1;
    if(cursor===row.contextIndex)row.dirty=0;
    const crossed=delta>0?((previous<.25&&ratio>.25)||(previous<.5&&ratio>.5)||(previous<.75&&ratio>.75)):delta<0?((previous>.25&&ratio<.25)||(previous>.5&&ratio<.5)||(previous>.75&&ratio<.75)):false;
    if(crossed){row.contextIndex=cursor;row.dirty=1;}
    row.ratio=f(Math.max(0,Math.min(1,ratio)));
   }
   state.pathWeights[side][path]=row.ratio>.25?f(coefficient*length):0;
  }
 }
 state.prepareBudget>>>=1;if(state.prepareBudget<500)state.prepareBudget=state.fallbackBudget;
}
