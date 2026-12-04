import {NativeZoningGenerationPool,NativeZoningCornerReferences} from '../../src/zoning-pools.js';
const f=Math.fround;
export function nativeAllocationState(row){
  const indexed=[],terrainQueries=[];
  const store={bounds:[...row.options.bounds],cornerPool:new NativeZoningCornerReferences(row.initial.corners),parcelPool:new NativeZoningGenerationPool(row.initial.parcels),frontagePool:new NativeZoningGenerationPool(row.initial.frontages),corners:[],parcels:new Map(),frontages:new Map(),paths:new Map([['0000000000000000',{id:'0000000000000000',pathType:row.options.pathType}]]),pathTypeMask:[...row.options.pathTypeMask],endpoints:{at20:[null,null],at30:[null,null]},processorSlots:new Map([[0,{field0c:4,dirty:false}],[1,{field0c:4,dirty:false}]]),insertParcel:parcel=>indexed.push(parcel.id),sampleTerrain:point=>{terrainQueries.push(point);return [point[0],point[1],f(f(f(point[0]*.1)+f(point[1]*.05))+row.options.terrainZ)];}};
  return {store,indexed,terrainQueries};
}
export function snapshotNativeAllocationState(state,ids){const {store,indexed,terrainQueries}=state;return {ids,frontages:[...store.frontages.values()],parcels:[...store.parcels.values()].sort((a,b)=>parseInt(a.id.slice(8),16)-parseInt(b.id.slice(8),16)),corners:store.corners,pools:{corners:store.cornerPool.snapshot(),parcels:store.parcelPool.snapshot(),frontages:store.frontagePool.snapshot()},endpoints:store.endpoints,indexed,terrainQueries,processorSlots:[...store.processorSlots.values()]};}
