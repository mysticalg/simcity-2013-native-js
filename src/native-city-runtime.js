import {createNativeCitizenRuntimeFactory} from './native-citizen-runtime-factory.js';
import {createNativeWorkerRoadRuntime} from './native-worker-road-runtime.js';
import {createNativeWorkerWorld} from './native-worker-world-factory.js';

// Actual production composition. No trip, resource, target, route or movement
// result is supplied by a test callback. Each owner shares the same City core.
export function createNativeCityRuntimeFactory({assets,hostSeeds}){
 const factory=createNativeCitizenRuntimeFactory({assets,hostSeeds,createTransport:context=>{
  const roadRuntime=createNativeWorkerRoadRuntime(context);
  return createNativeWorkerWorld({...context,roadRuntime});
 }});
 factory.availableFor=state=>!!(state.nativeHidden&&state.nativeUnits?.pool&&
  Array.isArray(state.nativeGlobals?.controlWords)&&state.nativeMaps&&typeof state.terrain?.height==='function');
 return factory;
}
