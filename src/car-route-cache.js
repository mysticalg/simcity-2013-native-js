import {nativeVehicleInitializeRouteCache} from './vehicle-route-cache.js';
import {nativeVehicleExtendCache} from './vehicle-cache-extension.js';
import {nativeCarAcquireRouteReservations} from './car-route-reservations.js';
import {nativeVehicleRouteGeometryProviders} from './vehicle-route-geometry.js';
import {nativeVehicleSelectQueriedRoute} from './vehicle-route-query.js';
// Connect the recovered cache/extension routines to real reservation entry.
// Graph classification and route selection stay with their owning context;
// missing destination data cannot become synthetic continuation rows.
export function nativeInitializeCarRouteCache(state,actor,common,record,path,direction,flag,providers){
 if(!Array.isArray(state?.roadGraph?.pathSlots)||!Number.isInteger(state.identity30)||state.identity30<0||state.identity30>0xffffffff||typeof providers?.contextForSink!=='function'||!providers.routeExtension)throw Error('Original car route-cache world/context required');
 const geometry=providers.routeGeometry;
 if(geometry!==undefined&&geometry.graph!==state.roadGraph)throw Error('Original routing geometry must share the road graph');
 const extension={
  ...(geometry===undefined?{}:nativeVehicleRouteGeometryProviders(geometry)),
  pathNodeAt:(path,direction)=>state.roadGraph.paths[path]?.nodes?.[direction],
  selectRoute:(context,request)=>nativeVehicleSelectQueriedRoute(context,request),
  ...providers.routeExtension,
 };
 const acquire=(car,id,parameter,path,direction)=>nativeCarAcquireRouteReservations(state,car,common,id,parameter,path,direction,providers);
 return nativeVehicleInitializeRouteCache(actor,common,record,path,direction,flag,{
  isActivePath(path){const slot=state.roadGraph.pathSlots[path];if(slot===undefined)return false;if(!Number.isInteger(slot)||slot<0||slot>0xffffffff)throw Error('Original route path allocation slot required');return !(slot&1);},
  getRouteContext:(sink,flag)=>providers.contextForSink(sink,!!flag),
  enterPath:(car,value,id,parameter,path,direction)=>{if(value!==common)throw Error('Original route reservation common owner changed');acquire(car,id,parameter,path,direction);},
  extendCache:(car,cursor,index,context,record)=>nativeVehicleExtendCache(car,cursor,index,context,record,{...extension,handler:state.identity30,enterPath:acquire}),
 });
}
