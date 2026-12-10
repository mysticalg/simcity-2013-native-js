import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph,nativeWorkerRoadMovement,nativeWorkerUnitPathStyles} from './native-worker-roads.js';
import {NativeWorkerRoadRouting} from './native-worker-road-routing.js';
import {nativeRoadNodeDefinitionProviders,nativeBuildRoadNodeManager,nativeRoadNodeProfiles} from './native-road-node-manager.js';
import {nativeRoadFamilyMask} from './road-connection-mask.js';
import {NativeStaticRoadQueries} from './static-road-queries.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeRouteCostProcess,nativeRouteCostRefreshPath,nativeRouteCostDirection,nativeRouteCostChangeCount} from './route-cost-update.js';
import {nativeVehicleRotateContext} from './vehicle-routing-prepare.js';
import {nativeBuildConnectedUnitPathScene} from './unit-road-connector.js';
import {unitEntryOrigin,unitEntryAxes} from './worker-frame-runtime.js';
import {vehicleOrientationReference,vehicleVerticalFallback} from './native-runtime-constants.js';
import {unitLotSizeDefault,unitLotSizeMinimum,unitLotSizeMinimumNegative} from './unit-placement-runtime.js';
import {nativeUnitPlacementFrame} from './native-city-lot-frame.js';
import {nativeAttachUnitRoadSource} from './unit-road-source-projection.js';
import {nativeUnitRoadBounds,nativeHeadlessUnitRoadSource} from './unit-road-source-anchor.js';
import {nativeVehicleNodePathPredicate} from './vehicle-node-path-predicate.js';
import {nativeProcessTransportRouteContexts} from './transport-route-processing.js';
import {nativeFallbackCarRoadAdmission} from './car-road-admission.js';
import {nativeInitializeCarRoadEntry} from './car-road-entry.js';
import {nativeInitializeCarRouteCache,nativeShiftCarRouteCache} from './car-route-cache.js';
import {nativeVehicleQueueInsertion} from './vehicle-queue-insert.js';
import {nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
import {nativeCarRetireOverBudget} from './car-budget-retirement.js';
import {nativeInitializeCarSink} from './car-actor-initialization.js';
import {nativeCarAcquireRouteReservations} from './car-route-reservations.js';
import {nativePrepareCarWorldPrefix} from './car-world-prefix.js';
import {nativeUpdateCarUnitWaiting} from './car-unit-waiting.js';
import {nativeAdvanceCarCandidate} from './car-candidate-advance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
import {nativeCarLaneAtCachedPath} from './car-road-horizons.js';
import {nativeVehicleAdvanceFurther} from './vehicle-advance-further.js';
import {nativeCarEnterTargetUnit} from './car-destination-mode.js';
import {nativeUnitPathProperties} from './unit-path-loader.js';
import {nativeReadRoadPropertyArrays} from './road-property-arrays.js';
import {nativeCarDirectedCosts} from './car-directed-cost.js';
import {nativeCarFollowingObstruction} from './car-following-obstruction.js';
import {nativeCarRoadJunctionClear} from './car-junction-clearance.js';
import {nativeRoadJunctionStopsTraffic} from './road-node-stop-control.js';
import {nativeCarNodeConnectionKind} from './car-road-clearance.js';
import {nativeCarJunctionCurve} from './car-junction-curve.js';
import {nativeCarJunctionSpeedConfiguration} from './car-junction-speed-configuration.js';
import {nativeAdvanceRoadSignals,nativeRequestRoadSignalPhase,nativeRoadSignalRuntime} from './road-node-signals.js';
import {nativeCarReleaseJunctionOccupancy} from './car-junction-occupancy.js';
import {nativeCarEnterJunctionCurve} from './car-junction-entry.js';
import {nativeCarJunctionCanProceed} from './car-junction-priority.js';
import {nativeCarSpecialCurveStop} from './car-special-curve-stop.js';
import {nativeVehicleRoadHandoff} from './vehicle-road-handoff.js';
import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {carLaneChangeBasis} from './transport-branch-runtime.js';
import {nativeCreateCarQueue,nativeCarQueueBackingSnapshot} from './car-queue-backing.js';

const f=Math.fround,hex=n=>n.toString(16).padStart(8,'0');
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const clone=value=>JSON.parse(JSON.stringify(value));
const bits=value=>{const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);};
const rawRecord=record=>[bits(record.previousParameter),bits(record.nextParameter),bits(record.previousLane),bits(record.nextLane),record.agentId>>>0];
const unsupported=name=>()=>{throw Error('Original '+name+' owner is not yet integrated');};
function authoredSnapshot(value){return value instanceof Map?{kind:'map',value:clone([...value])}:{kind:'json',value:clone(value??null)};}
function scalar(properties,identity,type,fallback){
 const row=properties.get(identity);if(row===null||row.type!==type)return fallback;
 const value=row.flags&0x30?row.value?.[0]:row.value;
 if(type===32){if(!Array.isArray(value)||value.length!==3||!value.every(word))throw Error('Actual original road-context Key required');return value;}
 if(type===1){if(typeof value==='boolean')return value;if(!Number.isInteger(value)||value<0||value>255)throw Error('Actual original Boolean required');return value!==0;}
 if(!Number.isFinite(value)||!Number.isFinite(f(value))||(type===10&&!word(value)))throw Error('Actual original road-context scalar required');
 return type===13?f(value):value;
}
function globalProperties(asset){
 if(asset?.role!=='original-worker-world-properties')throw Error('Recovered original Vehicle global configuration required');
 return{get(id){const key=hex(id);if(!asset.globalFields.includes(key))throw Error('Original Vehicle global property has not been recovered');return asset.globalConfiguration.properties[key];}};
}

// One actual City graph, its original node manager, shared congestion fields,
// and ordered route contexts. The source's733760 sink lookup creates contexts
// lazily; no target capacity, route, lane interval or allowed kind is invented.
export class NativeWorkerRoadRuntime{
 constructor(context,{unitGeometryDefinition,placementFrameForUnit,sourceProjection}={}){
  const {state,assets,registry,randomStates}=context;
  if(!state?.terrain||typeof state.terrain.height!=='function'||!Array.isArray(state.roads)||!registry||!word(randomStates?.road?.word)||!word(randomStates?.scene?.word))throw Error('Actual prepared City roads/terrain and shared random owners required');
  this.context=context;this.state=state;this.assets=assets;this.registry=registry;this.randomStates=randomStates;
  this.facade=context.roadRuntimeFacade??this;
  const savedRoad=context.snapshot?.road??null;
  this.graphSourceRoads=savedRoad?.sourceRoads?clone(savedRoad.sourceRoads):savedRoad?.roadSignature?JSON.parse(savedRoad.roadSignature):clone(state.roads);
  this.graphSourceAuthored=savedRoad?.sourceAuthoredRoadCurves?clone(savedRoad.sourceAuthoredRoadCurves):authoredSnapshot(state.authoredRoadCurves);
  this.roadSignature=JSON.stringify(this.graphSourceRoads);this.authoredSignature=JSON.stringify(this.graphSourceAuthored);
  this.pendingGraph=savedRoad?.pendingGraph===true||this.roadSignature!==JSON.stringify(state.roads);
  this.cityRoadRevision=state.nativeRoadRevision??0;this.sourceRoads=state.roads;this.sourceCurves=state.authoredRoadCurves;this.sourceRoadCount=state.roads.length;
  this.configuration=globalProperties(assets.workerWorldProperties);
  this.registration=nativeWorkerRoadRegistry(assets.roadDefinitionProperties,assets.workerRoadProperties);
  const leftHandTraffic=scalar(this.configuration,0x0c621067,1,false);
  this.roadWorld=nativeWorkerRoadGraph(this.graphSourceRoads,this.registration,assets.traffic,(x,y)=>state.terrain.height(x,y));
  nativeWorkerUnitPathStyles(this.registration,assets.unitPaths,this.roadWorld.styles);
  const providers=nativeRoadNodeDefinitionProviders(this.registration,assets.roadNodeProperties);
  this.routeGeometry={...nativeBuildRoadNodeManager(this.roadWorld.graph,providers,{definitions:providers.getDefinitions(),profiles:nativeRoadNodeProfiles(this.registration,assets.roadNodeProperties),leftHandTraffic}),specialPaths:new Map(),transitions:[],nodePathFamilyMask:nativeRoadFamilyMask(this.registration.registry,0x2c7c7986)};
  this.movement=nativeWorkerRoadMovement(this.roadWorld,{handlerIdentity:0x54abdf8c,leftHandTraffic,
   stoppedTimeLimit:scalar(this.configuration,0x0f1009f1,13,30),orientationReference:vehicleOrientationReference,verticalFallback:vehicleVerticalFallback,routeGeometry:this.routeGeometry});
  Object.assign(this.movement,nativeCarJunctionSpeedConfiguration(this.configuration));
  //71F860 uses original local origin/forward/lateral globals. These are
  //captured source inputs, not the current road's inferred world-space axes.
  this.movement.laneChangeBasis=carLaneChangeBasis;
  for(const row of this.movement.primary)row.queues=row.queues.map(queue=>nativeCreateCarQueue(queue));
  this.queueBackingOwned=true;
  //FE5CDC lies in the original PE .data zero-fill tail: RVA9DC000,
  //virtualSize268F3C, rawSize473600, byteOffset2137308. The only code writes
  //are increments71DC47/733EE8. Fresh initialization is therefore zero.
  this.movement.junctionTickets={value:0};
  //0072E970 reads the SAME76-byte interval record's+20/+30 rows. These
  //are opposite-side source projections, not guessed next-path endpoints.
  this.movement.laneTransitionParameters=this.movement.laneIntervals.map(row=>[row.oppositeMinimum,row.oppositeMaximum]);
  this.contexts=[];this.sinkContexts=new Map();this.contextCursor=0;
  this.routing=new NativeWorkerRoadRouting(this.movement,{definitions:this.registration.definitions,
   excludedKinds:nativeRoadFamilyMask(this.registration.registry,0x69e76b61),fallbackBudget:scalar(this.configuration,0x0f10fcfc,10,6000),contextCursor:0},{
   getConfiguration:()=>this.configuration,getProperty:(owner,id)=>owner.get(id),nextContext:()=>{
    const next=nativeVehicleRotateContext(this.contexts,this.contextCursor);this.contextCursor=next.cursor;return this.contextCursor;
   }});
  this.staticRoadQueries=new NativeStaticRoadQueries(this.roadWorld.graph);
  this.costProviders={hasNodeRecord:node=>this.routeGeometry.nodes.has(node),nearestCurve:(position,radius,mask)=>this.staticRoadQueries.nearestCurve(position,radius,mask)};
  this.targetProjectionProviders=this.costProviders;
  this.unitGeometryDefinition=unitGeometryDefinition??(index=>{
   const asset=context.hiddenSinks.definitions[index]?.asset,record=assets.workerWorldProperties.units[asset]?.visualResource;
   if(!record)throw Error('Original Unit geometry definition properties required');
   const row=record.properties['0ccb7fc8'];let values=[unitLotSizeDefault,unitLotSizeDefault];
   if(row!==null&&row.type===48){values=row.flags&0x30?row.value?.[0]:row.value;if(!Array.isArray(values)||values.length!==2||!values.every(Number.isFinite))throw Error('Original Unit footprint Vector2 required');}
   values=values.map(n=>{n=f(n);return n>unitLotSizeMinimumNegative&&n<unitLotSizeMinimum?unitLotSizeMinimum:n;});
   return{width:values[0],depth:values[1]};
  });
  this.placementFrameForUnit=placementFrameForUnit??(unit=>{
   const row=unit.properties.get(0x0db7fb17);
   const value=row===null||row.type!==56?null:row.flags&0x30?row.value?.[0]:row.value;
   return nativeUnitPlacementFrame(value);
  });
  this.sourceProjection=sourceProjection??((route,unit)=>nativeAttachUnitRoadSource(route,unit,{
   unitReference:value=>{const record=this.source.unitViews.get(value)?.view.record;if(!record)throw Error('Actual source Unit lifetime required');const ref=record.root.runtime.reference;return[ref.slot,ref.stamp];},
   sourceAnchor:value=>nativeHeadlessUnitRoadSource(value,{propertiesForUnit:unit=>unit.properties,graphicsService:null,
    isModuleUnit:unit=>{
     const known=this.source.unitViews.get(unit),record=assets.workerWorldProperties.units[known?.view.record.asset]?.visualResource;
     if(!record)throw Error('Actual Unit module-definition properties required');
     const properties={get:id=>{const key=hex(id);if(!assets.workerWorldProperties.unitFields.includes(key))throw Error('Original module property not recovered');return record.properties[key];}};
     return scalar(properties,0x0fb2db9a,1,false)&&scalar(properties,0x0afe2feb,1,false);
    },boundsForUnit:unit=>nativeUnitRoadBounds(unit.properties)}),
  }));
  this.unitPathState={sourceStates:new Map(),roadStyles:this.movement.roadStyles,identity30:this.movement.identity30,leftHandTraffic,
   defaultConnectionType:this.registration.byIdentity.get(0x03106c2e)??-1,roadRandom:randomStates.road,waitingUpdates:[],
   waitingLimit2b4:scalar(this.configuration,0x0f10fd02,10,400),waitingCount2bc:0};
  this.admissionState={activeCount:0,limit2ac:0,limit2b0:this.routing.configuration.fallbackBudget,entries:[]};
  this.roadRevision=this.roadWorld.graph.changeCount;this.frameState={registryRevision:this.roadRevision,maskRefreshPending:false};
  this.frameTime={currentDelta:0,previousDelta:0};
  //The source manager's externally registered per-entry route interfaces
  //start empty. Browser meshes do not register a native external route.
  this.externalRouteInterfaces=[];
  this.movement.pathFlags=this.roadWorld.graph.paths.map(path=>{
   const properties=assets.workerRoadProperties.definitions[hex(this.registration.mapping.identities[this.roadWorld.graph.nodeKinds[path.nodeRecord]])];
   const owner={get:id=>{const key=hex(id);if(!assets.workerRoadProperties.fields.includes(key))throw Error('Original public path control property not recovered');return properties[key]??null;}};
   //723640's consumed low nibble of the76-byte public-path record+48.
   //Unconsumed native high bits/padding are deliberately not represented.
   return [0x0ee147fb,0x0db62aad,0x0db74e1e,0x0f9b2e0f].reduce((value,id,bit)=>value|(scalar(owner,id,1,false)?1<<bit:0),0);
  });
  this.movement.pathStates=this.movement.pathFlags.map(flags=>({flags}));
  Object.assign(this.movement,{roadRandom:randomStates.road,routeRandom:randomStates.road,random:randomStates.scene,curveRandom:randomStates.scene,
   nearestRadius:f(scalar(this.configuration,0x0a45647b,13,2)*f(assets.maps.playArea[3]-assets.maps.playArea[0])),
   excludedKinds:this.routing.configuration.excludedKinds,
   //733460 copies the separate B940136F family into handler+27C.
   //7227D0 reads it for turn transitions2/3, including after an upgrade.
   preferredExcludedKinds:nativeRoadFamilyMask(this.registration.registry,0xb940136f),budgetPathCache:new Map(),speedLimits:[]});
  //723640 explicitly resets the per-path optional speed-range vector. No
  //external speed-range registrations have occurred in this actual owner.
  for(const row of this.movement.primary)row.speedRanges=[];
 }
 bindWorld(world,source){
  if(this.world||world.roadWorld!==this.roadWorld||world.unitPathState!==this.unitPathState)throw Error('One actual Vehicle world must own this City graph');
  this.world=world;this.source=source;
  if(!Object.hasOwn(world,'roadChangesPending'))Object.defineProperty(world,'roadChangesPending',{get:()=>source.roadRuntime.hasPendingGraph()});
  const movement=this.movement,p=world.preparation;
  p.unitPathState=this.unitPathState;
  movement.shapes=world.shapes;
  Object.assign(p,{
   coreState:this.context.core,...(this.context.coreDelivery?{coreDelivery:this.context.coreDelivery}:{}),routeGeometry:this.routeGeometry,
   retireOverBudget:id=>nativeCarRetireOverBudget(movement,id,p),tryRetire:id=>nativeCarRetireOverBudget(movement,id,p),
   resolveSourceAttachment:(common,id)=>{
    //006c40e0 scans the real registered external route interfaces. Its empty
    //constructor-owned table has no callbacks or side effects to fabricate.
    if(this.externalRouteInterfaces.length)throw Error('Original registered external route attachment is not yet integrated');
    if(!world.handler.records.has(id)||world.handler.records.get(id)!==common)throw Error('Actual external route common owner required');
   },
   fallbackAdmission:(id,spawn)=>nativeFallbackCarRoadAdmission(p.getCommon(id),id,spawn,p),
   updateSinkVisual:(common,id)=>nativeInitializeCarSink(p.getActor(id),common,id,p),
   admitToRoad:(id,spawn)=>nativeInitializeCarRoadEntry(movement,p.getCommon(id),id,spawn,p),
   queueRecords:(path,direction)=>this.roadWorld.primary[path].queues[direction],
   commitEntryPose:(actor,common,id,parameter,path,direction)=>nativeCarAcquireRouteReservations(movement,actor,common,id,parameter,path,direction,p),
   nearestRoad:(position,radius,context)=>this.staticRoadQueries.nearestCurve(position,radius,context.allowedKinds),
   curve:path=>nativeGraphPathCurve(this.roadWorld.graph,path),
   refreshContext:context=>this.refreshContext(context),sweepContext:(context,budget)=>this.sweepContext(context,budget),
   allowEmptySink:sink=>scalar(source.sinkForIndex(sink).properties,0x0fb57fcb,1,false),
   directionalCosts:(context,path)=>context.costRecords.map(rows=>rows[path].value),
   sourceProperties:id=>p.transactionUnit(id,16)?.properties??null,
   pathProperties:path=>{const kind=this.roadWorld.graph.nodeKinds[this.roadWorld.graph.paths[path].nodeRecord];return this.pathProperties(kind);},
   contextDirection:(context,path)=>nativeRouteCostDirection(context,path),
   directedCosts:(context,id,path,parameter)=>nativeCarDirectedCosts(movement,context,id,path,parameter,p),
   initializeRoute:(actor,common,record,path,direction,flag)=>nativeInitializeCarRouteCache(movement,actor,common,record,path,direction,flag,p),
   enqueue:(actor,record,path,direction)=>this.enqueue(actor,record,path,direction),
   routeExtension:{getPathProperties:path=>{const kind=this.roadWorld.graph.nodeKinds[this.roadWorld.graph.paths[path].nodeRecord];return this.pathProperties(kind);},getProperty:(properties,id)=>properties.get(id)},
   sourceRowsForReference:reference=>{const slot=p.unitReferenceIndex(reference);return slot<0?null:this.unitPathState.sourceStates.get(slot)??null;},
   enqueueUnit:(source,path,direction,actor,record)=>this.enqueuePrivate(source,path,direction,actor,record),
   selectUnitWaitingPath:(context,unit)=>this.attachSource(context,unit)??-1,
   advanceDestination:(common,actor,record,path,direction)=>nativeAdvanceCarCandidate(movement,actor,path,direction,common,p),
   transactionTargetUnit:id=>p.transactionUnitIndex(id,16),unitSpawnPoints:slot=>source.graphics.unitForIndex(slot,p.unitReference(slot)),
   queryPlanSpawn:(points,sink)=>source.graphics.consumeSpawnPose(points,sink.identity)!==null,
   enterTarget:(id,target)=>nativeCarEnterTargetUnit(p.getCommon(id),id,target,p),
   buildNodeCurve:(from,fromDirection,to,toDirection,record,actor)=>nativeCarJunctionCurve(movement,from,fromDirection,to,toDirection,record,actor,p),
   clearStalledCar:unsupported('00735300 stalled-vehicle reset'),specialStop:(record,actor,path,direction,index)=>nativeCarSpecialCurveStop(movement,record,actor,path,direction,index,p),
   followingObstruction:(...args)=>nativeCarFollowingObstruction(movement,...args),
   roadJunctionClear:(...args)=>nativeCarRoadJunctionClear(movement,...args,p),junctionStopsTraffic:(node,path)=>nativeRoadJunctionStopsTraffic(this.routeGeometry,node,path,{runtime:nativeRoadSignalRuntime}),
   requestJunctionSignal:(node,path)=>nativeRequestRoadSignalPhase(this.routeGeometry,node,path),
   junctionKind:(node,path)=>nativeCarNodeConnectionKind(this.routeGeometry.nodeConnections,node,path),
   junctionCanProceed:(...args)=>nativeCarJunctionCanProceed(movement,...args,p),
   roadJunctionMustYield:(record,actor,path,direction)=>!nativeCarJunctionCanProceed(movement,record,actor,path,direction,p),
   enterJunctionCurve:(payload,path,direction,overflow)=>nativeCarEnterJunctionCurve(movement,payload,path,direction,overflow,p),
   hasSpecialNodePath:path=>this.routeGeometry.specialPaths.has(path),
   acquireReservations:(actor,common,id,parameter,path,direction)=>nativeCarAcquireRouteReservations(movement,actor,common,id,parameter,path,direction,p),
   enqueueSecondary:(path,direction,record,actor)=>this.enqueue(actor,record,path,direction,true),
   exitCurve:payload=>nativeVehicleRoadHandoff(payload,advance),
  });
  const advance={
   routePathAt:(actor,id,index)=>nativeVehicleCachedPathAt(movement,actor,id,index,p),
   pathLength:path=>this.roadWorld.graph.pathLengths[path],requiresCurveTransition:path=>this.routeGeometry.specialPaths.has(path),
   curveTransition:unsupported('public temporary turn-curve'),sampleTable:path=>movement.primary[path].samples,
   shiftRoute:(actor,record,path,direction)=>nativeShiftCarRouteCache(movement,actor,p.getCommon(record.agentId),record,path,direction,p),
   enqueue:(path,direction,record,actor)=>this.enqueue(actor,record,path,direction),getCommon:p.getCommon,
   releaseCurve:actor=>nativeCarReleaseJunctionOccupancy(movement,actor,this.routeGeometry),
   chooseLane:(actor,id,index)=>nativeCarLaneAtCachedPath(movement,actor,id,index,p),
   //Vehicle vtableD26B84+14C resolves7242D0 in both verified read-only
   //captures: entry completion releases the actual route reservations.
   exitSpecial:(actor,common)=>nativeReleaseCarRouteReservations(actor,common,p),
   initRoute:(actor,common,record,path,direction,flag)=>nativeInitializeCarRouteCache(movement,actor,common,record,path,direction,flag,p),
  };
  advance.advanceFurther=(state,path,direction,overflow)=>nativeVehicleAdvanceFurther(state,path,direction,overflow,advance);
  const context={...advance,roadEntry:advance,destination:{state:movement,providers:p},roadLifecycle:{state:movement,providers:p}};
  world.bindMovement(movement,context,{
   beforePlanning:()=>nativePrepareCarWorldPrefix(movement,this.unitPathState,p),
   afterPrivatePoses:()=>{const waiting={...movement,...this.unitPathState,waitingCount2bc:0};for(const slot of this.unitPathState.sourceStates.keys())nativeUpdateCarUnitWaiting(waiting,slot,p);this.unitPathState.waitingCount2bc=waiting.waitingCount2bc;movement.budgetPathCache.clear();},
   retirement:{attempts:()=>scalar(this.configuration,0x0f1102a6,10,2),drawIndex:limit=>nativeVehicleRouteRandomInteger(this.randomStates.road,limit),removeAgent:id=>nativeCarRetireOverBudget(movement,id,p)},
  });
 }
 pathProperties(kind){
  const resource=hex(this.registration.mapping.identities[kind]),properties=this.assets.workerRoadProperties.definitions[resource];
  if(!properties)throw Error('Actual public path visual properties required');
  return{get:id=>{const key=hex(id);if(!this.assets.workerRoadProperties.fields.includes(key))throw Error('Original public path property has not been recovered');return properties[key]??null;}};
 }
 queueContextIndex(actor,common,path){
  if(common.entryIndex<0)return -1;
  const entry=actor.backupEntry60>=0?actor.backupEntry60:common.entryIndex;
  const metadata=this.assets.carAdmissionProperties.entries[this.world.entryKeys[entry]]?.visual;
  if(!metadata)throw Error('Original Vehicle visual appearance property owner required');
  const properties=nativeUnitPathProperties(this.assets.carAdmissionProperties,metadata.resource);
  const arrays=nativeReadRoadPropertyArrays(properties,[{identity:0x0ffcc3cd,type:32},{identity:0x0ffcc3fd,type:0x80000020}]);
  const kind=this.roadWorld.graph.nodeKinds[this.roadWorld.graph.paths[path].nodeRecord];
  for(let i=0;i<arrays.count;i++)if((this.registration.byIdentity.get(arrays.values[0][i][0])??-1)===kind){
   const key=arrays.values[1]?.[i]?.[0];if(!word(key))throw Error('Actual optional Vehicle appearance replacement row required');
   return this.source.entryIndices.get(key)??-1;
  }
  return -1;
 }
 enqueue(actor,record,path,direction,secondary=false){
  const queue=(secondary?this.movement.secondary:this.movement.primary)[path].queues[direction],common=this.world.preparation.getCommon(record.agentId);
  const result=nativeVehicleQueueInsertion({records:queue,record:rawRecord(record),flags:actor.flags,storedContext:actor.backupEntry60,displayContext:common.entryIndex,
   pathIndex:path,pathFlags:this.movement.pathFlags[path],contextIndex:this.queueContextIndex(actor,common,path)});
  actor.flags=result.flags;actor.backupEntry60=result.storedContext;
  if(result.sceneChanges.length){common.entryIndex=result.displayContext;this.world.preparation.setSceneEntry(record.agentId,result.displayContext);}
  if(result.inserted)queue.push(result.record);return result.inserted;
 }
 enqueuePrivate(source,path,direction,actor,record){
  const queue=source.pathRows[path].queues[direction],common=this.world.preparation.getCommon(record.agentId);
  const result=nativeVehicleQueueInsertion({records:queue,record:rawRecord(record),flags:actor.flags,storedContext:actor.backupEntry60,displayContext:common.entryIndex,pathIndex:-1});
  actor.flags=result.flags;if(result.inserted)queue.push(result.record);return result.inserted;
 }
 contextForSink(sink,create){
  if(this.delegate)return this.delegate.contextForSink(sink,create);
  if(!Number.isInteger(sink)||sink<0||sink>=this.registry.mapping.sinks.length)return null;
  if(this.sinkContexts.has(sink))return this.sinkContexts.get(sink);
  if(!create)return null;if(!this.source)throw Error('Actual Vehicle sink owner is not bound');
  const definition=this.registry.sinkDefinition(sink),view=this.source.sinkForIndex(sink),properties=view.properties;
  const family=scalar(properties,0x0d64c2a7,32,null),mask=nativeRoadFamilyMask(this.registration.registry,family===null?0x979cc22e:family[0]);
  if(!Array.isArray(definition.rawC)||definition.rawC.length!==8)throw Error('Original finalized sink road mask required');
  for(let i=0;i<8;i++)mask[i]=(mask[i]&definition.rawC[i])>>>0;
  const result=this.routing.createRouteContext({allowedKinds:mask,modeByte:scalar(properties,0x0e38c23f,1,false)?1:0,directionInput:0},{getProperty:id=>this.configuration.get(id)});
  const area=this.assets.maps.playArea;
  if(!Array.isArray(area)||area.length!==6||!area.every(Number.isFinite))throw Error('Actual original City play area required');
  result.targetRadius84=scalar(view.logicalProperties,0x0a45647a,13,f(scalar(this.configuration,0x0a45647a,13,2)*f(area[3]-area[0])));
  result.sourceUnitCache=new Map();result.updated88=0;
  Object.defineProperties(result,{capacity30:{get:()=>result.totalCount},routeState:{value:result},randomState:{value:this.randomStates.road},
   hasNodeRecord:{value:this.costProviders.hasNodeRecord},isSpecialPath:{value:path=>this.routeGeometry.specialPaths.has(path)},
   nodePathPredicate:{value:(node,path)=>nativeVehicleNodePathPredicate(this.routeGeometry,node,path)}});
  this.contexts.push(result);this.sinkContexts.set(sink,result);return result;
 }
 attachSource(context,unit){
  if(this.delegate)return this.delegate.attachSource(context,unit);
  if(!this.contexts.includes(context)||typeof this.sourceProjection!=='function')throw Error('Actual original Unit source projection owner required');
  const hit=this.sourceProjection(context,unit);return hit===null?null:hit.path;
 }
 notifyRouteChange(context,path){
  if(this.delegate)return this.delegate.notifyRouteChange(context,path);
  if(!this.contexts.includes(context))throw Error('Actual original route context required');nativeRouteCostRefreshPath(context,path,this.costProviders);
 }
 prepareUnitScene(unit,properties,filter){
  if(this.delegate)return this.delegate.prepareUnitScene(unit,properties,filter);
  if(typeof this.unitGeometryDefinition!=='function'||typeof this.placementFrameForUnit!=='function')throw Error('Actual original Unit geometry and P placement owners required');
  return nativeBuildConnectedUnitPathScene(properties,filter,{roadGraph:this.roadWorld.graph,frameDefaults:{origin:unitEntryOrigin,axes:unitEntryAxes}},unit,0x03106c2e,{
   connectionTypeForKey:id=>this.registration.byIdentity.get(id)??-1,
   unitGeometryDefinition:this.unitGeometryDefinition,placementFrameForUnit:this.placementFrameForUnit,
   roadDefinitionForType:kind=>this.registration.registry.get(kind)});
 }
 refreshContext(context){
  if(this.delegate)return this.delegate.refreshContext(context);
  if(!this.contexts.includes(context))throw Error('Actual original context refresh owner required');
  //Complete71EC00→7240A0: recompute free amounts from each real registered
  //target's capacity and its key-owned point reservations, in native order.
  for(let path=0;path<context.directional[0].length;path++)this.refreshContextPath(context,path);
 }
 refreshContextPath(context,path){
  if(this.delegate)return this.delegate.refreshContextPath(context,path);
  if(!this.contexts.includes(context)||!Number.isInteger(path)||path<0||path>=context.directional[0].length)throw Error('Actual original per-path context refresh owner required');
  const graph=this.roadWorld.graph;
   if(path>=graph.pathSlots.length||graph.pathSlots[path]&1)return;
   const kind=graph.nodeKinds[graph.paths[path].nodeRecord];
   if(kind>=256||!(context.allowedKinds[kind>>>5]&(1<<(kind&31))))return;
   let dirty=this.routing.storage.congestion[0][path].dirty|this.routing.storage.congestion[1][path].dirty;
   if(context.searching105)dirty=0;
   for(const side of[0,1]){
    const row=context.directional[side][path];let count=0;
    for(const candidate of row.records){
     const target=this.context.core.targetRecords[candidate.key];
     if(!Number.isInteger(target?.capacity))throw Error('Actual registered original route target capacity required');
     const points=this.source.carSinks.targetPoints.get(candidate.key);if(!points)continue;
     for(let i=0;i<points.length;i++)if(points[i].path===path){
      const amount=points.length>1?Math.trunc(target.capacity/points.length)+(target.capacity%points.length>i?1:0):target.capacity;
      count=(count+Math.max(0,(amount-points[i].amount)|0))|0;
     }
    }
    const delta=(count-row.count)|0;if(dirty||delta!==0)nativeRouteCostChangeCount(context,path,side,delta,this.costProviders);
   }
 }
 sweepContext(context,budget){nativeRouteCostProcess(context,budget,this.costProviders);}
 processContextChanges(){
  const owner=this;
  return nativeProcessTransportRouteContexts(this,{nextContext(state){const next=nativeVehicleRotateContext(owner.contexts,state.contextCursor);state.contextCursor=next.cursor;return next.context;},
   refreshContext:context=>this.refreshContext(context),processContext:(context,budget)=>this.sweepContext(context,budget)});
 }
 recountEntries(){
  //Whole83DA10→83FD60 and727700. Retained queue duplicates intentionally
  //remain duplicate counts; this is not actors.size or a synthetic census.
  const entries=this.world.handler.entries;this.admissionState.activeCount=0;
  for(const entry of entries){entry.count=0;entry.ids.length=0;}
  const add=id=>{if(id<0)return;const common=this.world.handler.records.get(id);if(!common||common.sinkIndex<0||common.entryIndex<0)return;
   const entry=entries[common.entryIndex];if(!entry)throw Error('Actual Vehicle entry count owner required');
   this.admissionState.activeCount=(this.admissionState.activeCount+1)>>>0;entry.count=(entry.count+1)>>>0;entry.ids.push(id);};
  const queue=rows=>{for(const row of rows)for(const side of[0,1])for(const record of row.queues[side])add(record[4]|0);};
  queue(this.movement.primary);for(const source of this.unitPathState.sourceStates.values())queue(source.pathRows);
  queue(this.movement.secondary);for(const id of this.unitPathState.waitingUpdates)add(id);this.unitPathState.waitingUpdates.length=0;
 }
 advanceTick(world,delta){
  if(this.delegate)return this.delegate.advanceTick(world,delta);
  if(world!==this.world)throw Error('Actual owned Vehicle world required');
  this.queueBackingOwned=true;
  const live=this.observeRoadChanges();
  //TEMPORARY browser host bridge, NOT original immediate graph-remap parity:
  //already registered journeys retain their exact graph until actually empty.
  //No admission, completion, queue, position or random word is manufactured.
  if(this.pendingGraph&&this.vehicleGraphEmpty()){
   const next=this.rebuildEmptyGraph(live);return next.advanceTick(world,delta);
  }
  return world.update(delta,{state:this.frameState,time:this.frameTime,
   privateSourcesDirty:()=>this.routeGeometry.graphChangeCount!==this.roadWorld.graph.changeCount,
   refreshPrivateSources:unsupported('changed private-source road manager refresh'),routeRegistryRevision:()=>this.roadRevision,
   refreshRouteContexts:unsupported('changed public route registry refresh'),refreshMasks:unsupported('changed Vehicle road masks refresh'),
   processContextChanges:()=>this.processContextChanges(),
   prepareMovement:()=>{this.admissionState.limit2ac=this.routing.prepare();},afterMove:()=>this.recountEntries(),
  });
 }
 finishFrame(delta){
  if(this.delegate)return this.delegate.finishFrame(delta);
  //Original63606C→006D1E80 runs this once AFTER car/core work, rather than
  //once per Vehicle's bounded substep. The browser has no native UI service.
  return nativeAdvanceRoadSignals(this.routeGeometry,delta,{frameWord:null});
 }
 observeRoadChanges(){
  if(this.delegate)return this.delegate.observeRoadChanges();
  const live=this.state.nativeUnits===this.context.city.nativeUnits?this.context.city:this.state;
  if((live.nativeRoadRevision??0)!==this.cityRoadRevision||live.roads!==this.sourceRoads||live.roads.length!==this.sourceRoadCount||live.authoredRoadCurves!==this.sourceCurves)this.pendingGraph=true;
  return live;
 }
 hasPendingGraph(){if(this.delegate)return this.delegate.hasPendingGraph();this.observeRoadChanges();return this.pendingGraph;}
 vehicleGraphEmpty(){return this.world.actors.size===0&&![...this.world.pool.transactions.values()].some(transaction=>transaction.handler===0x54abdf8c);}
 rebuildEmptyGraph(state){
  if(this.delegate)return this.delegate.rebuildEmptyGraph(state);
  const world=this.world,source=this.source,core=this.context.core;
  if(world.actors.size||[...world.pool.transactions.values()].some(transaction=>transaction.handler===0x54abdf8c))
   throw Error('Original active-vehicle road graph mutation owner is not yet integrated; retained traffic is preserved');
  //Reconstructing a graph without any Vehicle is a storage adaptation of
  //cold native graph/context construction and genuine target registration.
  //Core targets, Unit lifetimes/inventories, handler registry, clocks and both
  //shared RNG words survive unchanged. No live actor can be reset here.
  const next=new NativeWorkerRoadRuntime({...this.context,state,snapshot:null,roadRuntimeFacade:this.facade});
  next.movement.junctionTickets=this.movement.junctionTickets;
  const previous={roadWorld:world.roadWorld,unitPathState:world.unitPathState,admissionState:world.admissionState,movement:world.movement,
   preparation:{...world.preparation},scenes:source.scenes,roadRuntime:source.roadRuntime,
   routing:source.carSinks.routing,projectionProviders:source.carSinks.projectionProviders,targetPoints:source.carSinks.targetPoints,facadeDelegate:this.facade.delegate};
  try{
   world.roadWorld=next.roadWorld;world.unitPathState=next.unitPathState;world.admissionState=next.admissionState;
   next.admissionState.entries=world.handler.entries;
   source.scenes=new WeakMap();source.roadRuntime=next;
   source.carSinks.routing=next.routing;source.carSinks.projectionProviders=next.targetProjectionProviders;source.carSinks.targetPoints=new Map();
   //Existing registered callbacks still reference the original facade; their
   //context lookup must reach the new owner during target re-registration.
   this.delegate=next;this.facade.delegate=next;next.bindWorld(world,source);
   const free=new Set(core.targetPool.free),carHandler=source.sinkHandlerIndicesByIdentity.get(0x54abdf8c);
   for(let key=0;key<core.targetPool.size;key++){
    if(free.has(key))continue;const target=core.targetRecords[key];
    if(!target||target.unitIndex<0||!source.sinkHandlerIndices(target.sinkIndex).includes(carHandler))continue;
    const view=source.hiddenSinks.current(target.unitIndex),bindingIndex=view.unit.deliveryRules.findIndex(row=>row.targetIndex===key);
    if(bindingIndex<0)throw Error('Actual original graph-refresh target binding required');
    source.carSinks.register(key,target.unitIndex,bindingIndex,source.hiddenSinks.definitions[view.unit.definitionIndex].deliveryBindings[bindingIndex]);
   }
   next.recountEntries();
  }catch(error){
   delete this.delegate;
   if(previous.facadeDelegate)this.facade.delegate=previous.facadeDelegate;else delete this.facade.delegate;
   world.roadWorld=previous.roadWorld;world.unitPathState=previous.unitPathState;world.admissionState=previous.admissionState;world.movement=previous.movement;
   Object.assign(world.preparation,previous.preparation);source.scenes=previous.scenes;source.roadRuntime=previous.roadRuntime;
   source.carSinks.routing=previous.routing;source.carSinks.projectionProviders=previous.projectionProviders;source.carSinks.targetPoints=previous.targetPoints;
   throw error;
  }
  for(const owner of new Set([this,this.facade]))for(const field of ['roadWorld','unitPathState','admissionState','movement','registration','routing','routeGeometry','contexts','sinkContexts','targetProjectionProviders'])
   Object.defineProperty(owner,field,{configurable:true,enumerable:true,get:()=>next[field]});
  return next;
 }
 snapshot(){
  if(this.delegate)return this.delegate.snapshot();
  this.observeRoadChanges();
  const fields=['allowedKinds','totalCount','field34','configuration','continuationCounts','costRecords','pathFlags','pathStates','modeByte','controlByte105','directionFlag','targetRadius84','updated88'];
  return{format:1,registration:this.registration.mapping,roadSignature:this.roadSignature,authoredSignature:this.authoredSignature,
   sourceRoads:clone(this.graphSourceRoads),sourceAuthoredRoadCurves:clone(this.graphSourceAuthored),pendingGraph:this.pendingGraph,
   frameState:clone(this.frameState),frameTime:clone(this.frameTime),contextCursor:this.contextCursor,prepareBudget:this.routing.prepareBudget,
   storage:clone(this.routing.storage),admission:{activeCount:this.admissionState.activeCount,limit2ac:this.admissionState.limit2ac,limit2b0:this.admissionState.limit2b0},
   primary:clone(this.movement.primary.map(row=>row.queues)),secondary:clone(this.movement.secondary.map(row=>({queues:row.queues,pendingPaths:row.pendingPaths}))),
   ...(this.queueBackingOwned?{primaryBacking:this.movement.primary.map(row=>row.queues.map(nativeCarQueueBackingSnapshot))}:{}),
   privateSources:clone([...this.unitPathState.sourceStates]),waitingUpdates:clone(this.unitPathState.waitingUpdates),waitingCount2bc:this.unitPathState.waitingCount2bc,
   budgetPathCache:clone([...this.movement.budgetPathCache]),
   junctionTicket:this.movement.junctionTickets.value,
   ...(this.routeGeometry.signalState===undefined?{}:{signalState:clone(this.routeGeometry.signalState)}),
   nodeControls:[...this.routeGeometry.nodes].filter(([,record])=>record.controlCounts!==undefined||record.signalPhases!==undefined).map(([node,record])=>({node,
    ...(record.controlCounts===undefined?{}:{controlCounts:clone(record.controlCounts)}),...(record.signalPhases===undefined?{}:{signalPhases:clone(record.signalPhases)})})),
   contexts:[...this.sinkContexts].map(([sink,context])=>({sink,state:Object.fromEntries(fields.map(key=>[key,clone(context[key])])),
    heapEntries:clone(context.heap.entries),targets:context.directional.map(rows=>rows.map(row=>clone(row.records))),sourceUnitCache:clone([...context.sourceUnitCache]),
    ...(Object.hasOwn(context,'distance78')?{distance78:context.distance78}:{}),...(Object.hasOwn(context,'searching105')?{searching105:context.searching105}:{})})),
  };
 }
 restore(saved){
  if(this.delegate)return this.delegate.restore(saved);
  if(saved?.format!==1||JSON.stringify(saved.registration)!==JSON.stringify(this.registration.mapping)||saved.roadSignature!==this.roadSignature||saved.authoredSignature!==this.authoredSignature)
   throw Error('Saved original traffic graph differs from prepared City roads');
  if(this.contexts.length||!Array.isArray(saved.primary)||saved.primary.length!==this.movement.primary.length||!Array.isArray(saved.secondary)||saved.secondary.length!==this.movement.secondary.length)
   throw Error('Canonical cold original traffic graph storage required');
  for(const key of['pathWeights','congestion'])for(const side of[0,1])this.routing.storage[key][side].splice(0,this.routing.storage[key][side].length,...clone(saved.storage[key][side]));
  this.queueBackingOwned=Object.hasOwn(saved,'primaryBacking');
  if(this.queueBackingOwned&&(!Array.isArray(saved.primaryBacking)||saved.primaryBacking.length!==saved.primary.length||saved.primaryBacking.some(row=>!Array.isArray(row)||row.length!==2)))throw Error('Saved primary queue backing coverage differs');
  for(let path=0;path<saved.primary.length;path++){
   for(const side of[0,1])this.movement.primary[path].queues[side]=nativeCreateCarQueue(saved.primary[path][side],this.queueBackingOwned?saved.primaryBacking[path][side]:undefined);
   Object.assign(this.movement.secondary[path],clone(saved.secondary[path]));
  }
  this.frameState=clone(saved.frameState);this.frameTime=clone(saved.frameTime);this.contextCursor=saved.contextCursor;this.routing.prepareBudget=saved.prepareBudget;
  Object.assign(this.admissionState,clone(saved.admission));this.unitPathState.sourceStates=new Map(clone(saved.privateSources));
  this.unitPathState.waitingUpdates=clone(saved.waitingUpdates);this.unitPathState.waitingCount2bc=saved.waitingCount2bc;this.movement.budgetPathCache=new Map(clone(saved.budgetPathCache));
  for(const row of saved.nodeControls??[]){const record=this.routeGeometry.nodes.get(row.node);if(!record)throw Error('Saved original node control owner differs');
   for(const field of ['controlCounts','signalPhases'])if(Object.hasOwn(row,field))record[field]=clone(row[field]);}
  if(Object.hasOwn(saved,'signalState'))this.routeGeometry.signalState=clone(saved.signalState);
  if(Object.hasOwn(saved,'junctionTicket')){if(!Number.isInteger(saved.junctionTicket)||saved.junctionTicket<0||saved.junctionTicket>65535)throw Error('Saved original junction-ticket word required');this.movement.junctionTickets.value=saved.junctionTicket;}
  for(const row of saved.contexts){
   const context=this.contextForSink(row.sink,true),savedState=row.state;
   for(const side of[0,1])for(let path=0;path<context.costRecords[side].length;path++)Object.assign(context.costRecords[side][path],clone(savedState.costRecords[side][path]));
   for(const [field,value]of Object.entries(savedState))if(field!=='costRecords')context[field]=clone(value);
   for(const side of[0,1])for(let path=0;path<context.directional[side].length;path++)context.directional[side][path].records.push(...clone(row.targets[side][path]));
   context.heap.entries=clone(row.heapEntries);context.sourceUnitCache=new Map(clone(row.sourceUnitCache));
   for(const field of['distance78','searching105'])if(Object.hasOwn(row,field))context[field]=row[field];
  }
 }
}

export function createNativeWorkerRoadRuntime(context){return new NativeWorkerRoadRuntime(context);}
