const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
//006CBC00 allocates twelve bytes at incident+4C and explicitly clears all
//three words. The two-arm006CA0D0 branch only sets kind1 and returns before
//signal/graphics setup. Preserve the actual mutable owner independently of
//the geometry; signal-bearing classification is outside this initializer.
export function nativeInitializeTwoArmStopControls(record){
 if(!Array.isArray(record?.records)||record.records.length!==2||!Array.isArray(record.connectionKinds)||record.connectionKinds.length!==2||record.connectionKinds.some(kind=>kind!==1)||Object.hasOwn(record,'controlCounts'))throw Error('Fresh original two-arm incident constructors required');
 record.controlCounts=[[0,0,0],[0,0,0]];return record.controlCounts;
}
function count(record,index){const counts=record.controlCounts?.[index];if(!Array.isArray(counts)||counts.length!==3||!counts.every(word))throw Error('Original incident stop-control count owner required');return counts[0];}
//Complete006C74A0. Raw kinds1..6 select the source switch table, with the
//actual mutable counters and two signal phase owners. Unsupported signal
//state is never normalized into a green light. Missing nodes return false.
export function nativeRoadJunctionStopsTraffic(manager,node,path,{runtime}={}){
 if(!(manager?.nodes instanceof Map)||!signed(node)||!signed(path))throw Error('Original node/path stop-control owner required');
 const record=manager.nodes.get(node);if(record===undefined)return false;
 if(!Array.isArray(record.records)||!Array.isArray(record.connectionKinds)||record.records.length!==record.connectionKinds.length)throw Error('Original incident stop-control records required');
 let stopped=false;
 for(let i=0;i<record.records.length;i++){
  const row=record.records[i],kind=record.connectionKinds[i];if(!signed(row?.encoded)||!signed(kind))throw Error('Original incident stop-control path/kind required');if((row.encoded>>1)!==path)continue;
  if(kind===1)stopped=count(record,i)!==0;
  else if(kind===3)stopped=true;
  else if(kind===5||kind===6){
   if(!Array.isArray(record.signalPhases)||record.signalPhases.length!==2)throw Error('Original junction signal-phase owner required');
   let elapsed,duration;
   for(const phase of record.signalPhases){
    if(!Array.isArray(phase?.paths)||phase.paths.length!==2||!phase.paths.every(signed))throw Error('Original junction signal through-pair owner required');
    if(!phase.paths.includes(path))continue;
    if(!finite(phase.elapsed)||!finite(phase.duration)||!word(phase.phase))throw Error('Original junction signal timer/state required');
    elapsed=f(phase.elapsed);duration=f(phase.duration);if(phase.phase===0||phase.phase===1)stopped=true;else if(phase.phase===2||phase.phase===3)stopped=false;
   }
   if(!stopped&&count(record,i)!==0){
    if(elapsed===undefined){if(!finite(runtime?.defaultTimer))throw Error('Original junction default signal timer required');elapsed=duration=f(runtime.defaultTimer);}
    if(!finite(runtime?.occupiedTimerMultiplier))throw Error('Original junction occupied-timer multiplier required');
    if(elapsed>f(f(runtime.occupiedTimerMultiplier)*duration))stopped=true;
   }
  }
 }
 return stopped;
}
