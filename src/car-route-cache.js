import {nativeVehicleInitializeRouteCache,nativeVehicleShiftRouteCache} from './vehicle-route-cache.js';
import {nativeVehicleExtendCache} from './vehicle-cache-extension.js';
import {nativeCarAcquireRouteReservations} from './car-route-reservations.js';
import {nativeVehicleRouteGeometryProviders} from './vehicle-route-geometry.js';
import {nativeVehicleSelectQueriedRoute} from './vehicle-route-query.js';
// Connect the recovered cache/extension routines to real reservation entry.
// Graph classification and route selection stay with their owning context;
// missing destination data cannot become synthetic continuation rows.
function cacheOwners(state,actor,common,record,providers){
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
 return {
  isActivePath(path){const slot=state.roadGraph.pathSlots[path];if(slot===undefined)return false;if(!Number.isInteger(slot)||slot<0||slot>0xffffffff)throw Error('Original route path allocation slot required');return !(slot&1);},
  getRouteContext:(sink,flag)=>providers.contextForSink(sink,!!flag),
  enterPath:(car,value,id,parameter,path,direction)=>{if(value!==common)throw Error('Original route reservation common owner changed');acquire(car,id,parameter,path,direction);},
  extendCache:(car,cursor,index,context)=>nativeVehicleExtendCache(actor,cursor,index,context,record,{...extension,handler:state.identity30,enterPath:acquire}),
 };
}
export function nativeInitializeCarRouteCache(state,actor,common,record,path,direction,flag,providers){
 return nativeVehicleInitializeRouteCache(actor,common,record,path,direction,flag,cacheOwners(state,actor,common,record,providers));
}
// 007295e0 uses record.agentId to resolve common+30 before refilling. Keep
// that identity on the common owner, rather than adding a serialized copy
// to the actor. Refill reaches the same real selector/classifier/reservations
// as initial entry, including native reinitialization when no cached row fits.
export function nativeShiftCarRouteCache(state,actor,common,record,path,direction,providers){
 if(!Number.isInteger(common?.sinkIndex)||common.sinkIndex< -0x80000000||common.sinkIndex>0x7fffffff)throw Error('Original shifted-route common identity required');
 const owners=cacheOwners(state,actor,common,record,providers),cache={rows:actor.rows,planIdentity:common.sinkIndex};
 nativeVehicleShiftRouteCache(cache,path,direction,{...owners,
  extendCache:(value,cursor,index,context)=>owners.extendCache(actor,cursor,index,context),
  initRoute:(value,path,direction,flag)=>nativeInitializeCarRouteCache(state,actor,common,record,path,direction,flag,providers),
 });
}
