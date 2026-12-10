const f=Math.fround;
const finite=value=>Number.isFinite(value)&&Number.isFinite(f(value));
const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const signed=value=>Number.isInteger(value)&&value>=-0x80000000&&value<=0x7fffffff;
const phases=['measureFrame','measureWork','bindingRevision','refreshBindingA','refreshBindingB',
 'phase736a90','phase739c80','phase7444a0','phase747820','phase7478e0','phase7490e0',
 'move74e690','commitPrivatePoses','move74ee20','notifyActor'];

// Complete 0074eea0 ordering. Timer samples and the protected optional-work
// thresholds remain explicit inputs. The actual walker force/movement phase
// owners are required, so the outer dispatcher cannot invent a route force.
export function nativePedestrianWorldFrame(state,delta,providers){
 if(!finite(delta))throw Error('Original pedestrian frame delta required');
 delta=f(delta);
 if(delta===0)return;
 if(!state||!finite(state.previousWorkSeconds)||!finite(state.thresholdSeconds)||
    !finite(state.thresholdFraction)||!signed(state.mode228)||
    !Array.isArray(state.notificationIds)||state.notificationIds.length>100000||
    !state.notificationIds.every(signed)||!providers||
    phases.some(name=>typeof providers[name]!=='function'))
  throw Error('Original pedestrian world frame state and phase owners required');
 for(const name of ['bindingA','bindingB']){
  const binding=state[name];
  if(binding!==null&&(!word(binding?.base)||!word(binding.cached)||
     !Object.hasOwn(binding,'revisionOwner')))
   throw Error('Original pedestrian binding revision owner required');
 }
 const measured=providers.measureFrame();
 if(!finite(measured))throw Error('Original pedestrian frame timer sample required');
 state.frameSeconds=f(measured);
 let budget=state.frameSeconds>2**-16?f(f(state.previousWorkSeconds)/state.frameSeconds):0;
 budget=Math.max(0,Math.min(1,budget));
 for(const [name,refresh]of [['bindingA','refreshBindingA'],['bindingB','refreshBindingB']]){
  const binding=state[name];
  if(binding===null)continue;
  let revision=0;
  if(binding.revisionOwner!==null){
   revision=providers.bindingRevision(binding.revisionOwner);
   if(!word(revision))throw Error('Original pedestrian current binding revision required');
  }
  if(((binding.base+revision)>>>0)!==binding.cached)providers[refresh]();
 }
 providers.phase736a90(budget);
 providers.phase739c80(budget);
 if(f(state.previousWorkSeconds)>f(state.thresholdSeconds)&&
    budget>f(state.thresholdFraction)&&state.mode228!==0)providers.phase7444a0();
 providers.phase747820(budget);
 providers.phase7478e0();
 providers.phase7490e0();
 providers.move74e690(delta);
 providers.commitPrivatePoses();
 providers.move74ee20(delta);
 // The vector end is snapshotted. Appends beyond that end are cleared along
 // with the visited entries, while edits within it remain visible to reads.
 const count=state.notificationIds.length;
 for(let index=0;index<count;index++){
  const identity=state.notificationIds[index];
  if(!signed(identity))throw Error('Original pedestrian pending notification identity required');
  providers.notifyActor(identity);
 }
 state.notificationIds.length=0;
 const work=providers.measureWork();
 if(!finite(work))throw Error('Original pedestrian work timer sample required');
 state.previousWorkSeconds=f(work);
}
