import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nodeSignalDefaultDuration,nodeSignalDefaultSecondaryDuration,nodeSignalInitialElapsed,nodeSignalOccupiedMultiplier} from './node-signal-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
export const nativeRoadSignalRuntime=Object.freeze({defaultDuration:nodeSignalDefaultDuration,defaultSecondaryDuration:nodeSignalDefaultSecondaryDuration,initialElapsed:nodeSignalInitialElapsed,defaultTimer:nodeSignalDefaultDuration,occupiedTimerMultiplier:nodeSignalOccupiedMultiplier});
function floats(properties,key){const row=properties.get(key);if(row===null||row.type!==13||!(row.flags&0x10))return[];if(!Array.isArray(row.value)||!row.value.every(finite))throw Error('Original signal duration Float array required');return row.value.map(f);}
function phaseState(phase){if(!Array.isArray(phase?.paths)||phase.paths.length!==2||!phase.paths.every(signed)||!Array.isArray(phase.flags)||phase.flags.length!==5||!phase.flags.every(byte))throw Error('Original mutable signal phase and flag bytes required');}
//006CBC00's three zero count words and006CA0D0's complete consumed signal
//initialization. Float state omitted by the original remains null until read.
export function nativeInitializeRoadNodeSignals(record,definitions,configuration,{runtime=nativeRoadSignalRuntime,graphicsService=null}={}){
 const n=record?.records?.length;if(!Number.isInteger(n)||n<2||n>4||typeof definitions?.get!=='function'||typeof configuration?.get!=='function'||graphicsService!==null)throw Error('Fresh original headless node signal owners required');
 if(record.controlCounts===undefined)record.controlCounts=Array.from({length:n},()=>[0,0,0]);
 if(record.signalPhases!==undefined)throw Error('Original signal state is already initialized');
 if(n===2){record.signalPhases=[{paths:[-1,-1]},{paths:[-1,-1]}];return record.signalPhases;}
 if(!['defaultDuration','defaultSecondaryDuration','initialElapsed'].every(key=>finite(runtime[key]))||!Array.isArray(record.throughPairs)||record.throughPairs.length!==2)throw Error('Original signal defaults and source through-pairs required');
 const a=nativeRoadKeyArray(configuration,0x0d48b8c3),b=nativeRoadKeyArray(configuration,0x0d48d2ea),families=record.records.map(row=>{
  const identity=definitions.get(row.kind)?.identity;for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i][0]===identity)return a[i][0];else if(b[i][0]===identity)return b[i][0];throw Error('Original signal road-family assignment required');
 });
 const keys=nativeRoadKeyArray(configuration,0x0d96972a),primary=floats(configuration,0x0d969733),secondary=floats(configuration,0x0e27baa6);
 const duration=(paths,single=false)=>{
  let selected=0,other=f(runtime.defaultSecondaryDuration);
  for(let i=0;i<keys.length;i++)if(record.records.some((row,j)=>paths.includes(row.encoded>>>1)&&families[j]===keys[i][0])){
   if(single){if(i<primary.length)selected=primary[i];if(i<secondary.length)other=secondary[i];}
   else if(i<primary.length&&selected<primary[i]){selected=primary[i];if(i<secondary.length)other=secondary[i];}
  }
  return{duration:selected===0?f(runtime.defaultDuration):selected,secondaryDuration:other};
 };
 const phase=(paths,phase,elapsed)=>({paths:[...paths],duration:f(runtime.defaultDuration),secondaryDuration:null,elapsed,phase,flags:[0,0,0,0,0]});
 const first=phase(record.throughPairs[0],2,f(runtime.defaultDuration)),last=phase(record.throughPairs[1],0,f(runtime.initialElapsed));
 if(n===4){Object.assign(first,duration(first.paths));first.elapsed=first.duration;Object.assign(last,duration(last.paths));}
 else if(record.connectionKinds.every(kind=>kind===5)){Object.assign(first,duration(first.paths));Object.assign(last,duration(last.paths,true));}
 record.signalPhases=[first,last];return record.signalPhases;
}
//Complete006C6F50: request byteAC of the FIRST matching source phase.
export function nativeRequestRoadSignalPhase(manager,node,path){
 if(!(manager?.nodes instanceof Map)||!signed(node)||!signed(path))throw Error('Original signal request owner required');const record=manager.nodes.get(node);if(record===undefined)return;
 if(!Array.isArray(record.signalPhases)||record.signalPhases.length!==2)throw Error('Original signal request phase owner required');
 for(const phase of record.signalPhases){if(!Array.isArray(phase?.paths)||phase.paths.length!==2||!phase.paths.every(signed))throw Error('Original signal request path owner required');if(phase.paths.includes(path)){phaseState(phase);phase.flags[0]=1;return;}}
}
//Complete006C65B0. Host frame-word service is explicit; null selects the
//source's absent-service branch. It does not introduce a second timer.
export function nativeAdvanceRoadSignals(manager,delta,{frameWord=null,runtime=nativeRoadSignalRuntime}={}){
 if(!(manager?.nodes instanceof Map)||!finite(delta)||delta<0||!(frameWord===null||signed(frameWord)))throw Error('Original signal frame inputs required');delta=f(delta);
 if(manager.signalState===undefined){if(frameWord!==null)throw Error('Original signal manager frame history required');manager.signalState={lastFrameWord:-1,stableElapsed:0,allowSwitch:true};}
 const state=manager.signalState;
 if(!signed(state.lastFrameWord)||!finite(state.stableElapsed)||typeof state.allowSwitch!=='boolean')throw Error('Original signal manager state required');
 if(frameWord!==null&&frameWord>=0&&frameWord===state.lastFrameWord){state.stableElapsed=f(f(state.stableElapsed)+delta);state.allowSwitch=state.stableElapsed>2;}
 else{state.lastFrameWord=frameWord??-1;state.stableElapsed=0;state.allowSwitch=true;}
 for(const record of manager.nodes.values()){
  const phases=record.signalPhases;if(!Array.isArray(phases)||phases.length!==2)throw Error('Original dynamic signal phases required');let completed=-1,special=false;
  for(let i=0;i<2;i++){
   const phase=phases[i];if(!Array.isArray(phase?.paths)||phase.paths.length!==2||!phase.paths.every(signed))throw Error('Original dynamic signal path owner required');if(phase.paths[0]===-1)continue;phaseState(phase);
   if(!finite(phase.elapsed)||!finite(phase.duration)||!Number.isInteger(phase.phase)||phase.phase<0||phase.phase>0xffffffff)throw Error('Original dynamic signal timer/state required');
   phase.elapsed=f(f(phase.elapsed)-delta);const opposite=phases[i^1];phaseState(opposite);
   if(phase.phase===1){if(phase.elapsed<=0){if(!finite(runtime.initialElapsed))throw Error('Original signal reset timer required');phase.elapsed=f(runtime.initialElapsed);phase.phase=0;phase.flags[1]=0;if(phase.flags[4]){phase.flags[4]=0;special=true;}completed=i;}}
   else if(phase.phase===2||phase.phase===3){
    if(!opposite.flags[0]&&!opposite.flags[3]&&!opposite.flags[2]&&!phase.flags[1]&&phase.elapsed<=0)phase.elapsed=f(f(phase.duration)*.25);
    if(!phase.flags[3]&&!phase.flags[2]){
     if(phase.elapsed<=0&&state.allowSwitch){if(!finite(phase.secondaryDuration))throw Error('Original signal secondary duration is uninitialized');phase.phase=1;phase.elapsed=f(phase.secondaryDuration);phase.flags[0]=phase.flags[1]=0;opposite.flags[0]=0;phase.flags[2]=0;continue;}
    }else if(phase.elapsed<=0)phase.elapsed=f(f(phase.duration)*.25);
    phase.flags[2]=0;
   }
  }
  if(completed!==-1){const phase=phases[completed^1];if(!finite(phase.duration))throw Error('Original signal next-phase duration required');phase.elapsed=special?f(f(phase.duration)*5):f(phase.duration);phase.phase=special?3:2;}
 }
 return state;
}
