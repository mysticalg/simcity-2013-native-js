import {nativeVehiclePrepareRouting} from './vehicle-routing-prepare.js';
import {nativeRouteContextConstruct,nativeRouteContextConfigure} from './route-context-setup.js';
import {nativeRouteContextResizeTables} from './route-context-tables.js';
import {nativeBindRouteTargetStorage} from './route-target-registration.js';
import {nativeCarTargetSearchRadius,nativeRegisterCarRoadTarget} from './car-target-registration.js';

const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const finite=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));

//004535f0/0083f2c0 growth used by007336f0 ->00840c50. Existing records
//retain their identity. Shrink is not requested by that source caller.
export function nativeGrowCarRoutingStorage(storage,count){
 if(!Number.isInteger(count)||count<0||count>100000||
    !Array.isArray(storage?.pathWeights)||storage.pathWeights.length!==2||
    !Array.isArray(storage.congestion)||storage.congestion.length!==2)
  throw Error('Original car routing vector owner and size required');
 const old=storage.pathWeights[0]?.length;
 if(!Number.isInteger(old)||storage.pathWeights.some(rows=>!Array.isArray(rows)||rows.length!==old||!rows.every(finite))||
    storage.congestion.some(rows=>!Array.isArray(rows)||rows.length!==old||rows.some(row=>!finite(row?.ratio)||!word(row.contextIndex)||!Number.isInteger(row.dirty)||row.dirty<0||row.dirty>255)))
  throw Error('Original parallel car routing storage required');
 for(const side of [0,1]){
  while(storage.pathWeights[side].length<count)storage.pathWeights[side].push(0);
  while(storage.congestion[side].length<count)storage.congestion[side].push({ratio:0,contextIndex:0,dirty:0});
 }
}

// Bind original preparation and route-context constructors to the SAME city
// graph and queue owners. Sink registration supplies counts later through
// its real target registry, while costs begin with the native unreachable
// sentinel from the recovered context/table constructors.
export class NativeWorkerRoadRouting{
 constructor(movement,configuration,providers){
  if(!movement?.roadGraph||!Array.isArray(movement.primary)||!Array.isArray(movement.pathProfiles)||
     movement.pathProfiles.length!==movement.primary.length||!Array.isArray(movement.roadStyles)||
     !configuration?.definitions||!Array.isArray(configuration.excludedKinds)||configuration.excludedKinds.length!==8||
     !configuration.excludedKinds.every(word)||!word(configuration.fallbackBudget)||!word(configuration.contextCursor)||
     !providers||['getConfiguration','getProperty','nextContext'].some(key=>typeof providers[key]!=='function'))
   throw Error('Actual city road routing graph, configuration and source providers required');
  this.movement=movement;
  this.configuration=configuration;
  this.providers=providers;
  this.storage=configuration.storage??{pathWeights:[[],[]],congestion:[[],[]]};
  if(movement.pathWeights!==undefined&&movement.pathWeights!==this.storage.pathWeights)throw Error('Existing city route weight owner differs');
  nativeGrowCarRoutingStorage(this.storage,movement.primary.length);
  if(this.storage.pathWeights[0].length!==movement.primary.length)throw Error('Car routing owner cannot shrink a retained graph');
  movement.pathWeights=this.storage.pathWeights;
  this.prepareBudget=0;
 }

 prepare(){
  const movement=this.movement,configuration=this.configuration;
  nativeGrowCarRoutingStorage(this.storage,movement.primary.length);
  const profiles=movement.primary.map((road,path)=>({
   style:movement.pathProfiles[path]?.styleIndex,
   queueCounts:road.queues.map(queue=>queue.length),
  }));
  const styleLaneCounts=new Array(movement.roadStyles.length);
  for(let index=0;index<movement.roadStyles.length;index++){
   const style=movement.roadStyles[index];
   if(style!==null&&style!==undefined)styleLaneCounts[index]=style.laneCount;
  }
  const state={
   ...this.storage,profiles,styleLaneCounts,pathLengths:movement.roadGraph.pathLengths,
   excludedKinds:configuration.excludedKinds,contextCursor:configuration.contextCursor,
   fallbackBudget:configuration.fallbackBudget,prepareBudget:this.prepareBudget,
  };
  nativeVehiclePrepareRouting(state,this.providers);
  this.prepareBudget=state.prepareBudget;
  return this.prepareBudget;
 }

 createRouteContext(bindings,propertyProvider){
  const context=nativeRouteContextConstruct();
  nativeRouteContextConfigure(context,{
   ...bindings,graph:this.movement.roadGraph,definitions:this.configuration.definitions,
   pathWeights:this.storage.pathWeights,
  },propertyProvider);
  nativeRouteContextResizeTables(context,this.movement.primary.length,this.configuration.definitions);
  nativeBindRouteTargetStorage(context);
  context.targetRadius84=nativeCarTargetSearchRadius;
  return context;
 }

 registerTarget(context,key,amount,record,providers){
  if(context?.graph!==this.movement.roadGraph)throw Error('Car targets must use the actual shared city route context');
  return nativeRegisterCarRoadTarget(this.movement,key,amount,record,context,providers);
 }
}
