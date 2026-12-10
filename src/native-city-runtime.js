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
 //Published browser saves before this runtime own none of these native
 //fields. First activation may use the selected shipped site's bootstrap;
 //an existing partial or complete owner must instead retain its saved data.
 factory.initializeUnownedLegacyCity=true;
 return factory;
}
