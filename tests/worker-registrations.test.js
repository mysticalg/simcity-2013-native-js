import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {singleConnectedUnitContext,runUnitRuleChain,countUnitRule} from '../src/unit-rules.js';
import {runWorkerDeparture,createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';
import {nativeStartCoreTransaction} from '../src/core-transaction-start.js';
import {nativeStartTransportHandler} from '../src/transport-handler-start.js';
import {nativeConstructCommonAgent,nativeInitializeCarCommonAgent,nativeResetCommonAgent} from '../src/car-common-initialization.js';
import {nativePrepareStartingCar,nativeReleaseCarRouteReservations} from '../src/car-actor-preparation.js';
import {nativeResetCarActor} from '../src/car-actor-state.js';
import {nativeGetOrCreateCarActor} from '../src/car-actor-storage.js';
import {nativeAllocateCarActorStorage,nativeCarActorAllocationPolicy} from '../src/car-actor-allocation.js';
import {commonAgentInitialPosition,commonAgentInitialDirection,carActorSourceReference,carActorConstructorRouteOrigin,carActorResetRouteOrigin,carPrivateQueueResetReference,coreTransactionResetPosition} from '../src/worker-runtime.js';
import {nativeCarAdmissionProperties} from '../src/car-admission-properties.js';
import {nativeCarShapeInputs,nativeInitializeCarShapeTable} from '../src/car-shape-table.js';
import {nativeUnitPathProperties,nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
import {nativeCarAttachToSource} from '../src/car-source-attachment.js';
import {nativePrepareCarQueueRecord,nativeCarHasUsableRoute} from '../src/car-queue-preparation.js';
import {nativeCarUnitExitStopDistance} from '../src/unit-exit-stop-distance.js';
import {nativePlanCarUnitQueue} from '../src/unit-queue-planning.js';
import {nativeMoveCarOutboundUnitStorage} from '../src/unit-departure-movement.js';
import {nativeInitializeCarRouteCache,nativeShiftCarRouteCache} from '../src/car-route-cache.js';
import {nativeVehicleCachedPathAt} from '../src/vehicle-cache-query.js';
import {nativeVehicleRequiresCurveTransition} from '../src/vehicle-route-geometry.js';
import {nativeCarEnterTargetUnit} from '../src/car-destination-mode.js';
import {nativeRouteContextConstruct,nativeRouteContextConfigure} from '../src/route-context-setup.js';
import {nativeRouteContextResizeTables} from '../src/route-context-tables.js';
import {nativeRouteCostChangeCount,nativeRouteCostProcess} from '../src/route-cost-update.js';
import {nativeVehicleQueueInsertion} from '../src/vehicle-queue-insert.js';
import {nativeGraphPathCurve} from '../src/graph-construction.js';
import {nativeLaneCurveSamples,nativeLaneDistanceAt} from '../src/lane-distance.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {nativePlanCarRoadStorage} from '../src/vehicle-road-planning.js';
import {nativeVehicleStepRoadFrame} from '../src/vehicle-road-frame.js';
import {vehicleOrientationReference,vehicleVerticalFallback} from '../src/native-runtime-constants.js';
import {nativeVehiclePathSpeedLimit} from '../src/vehicle-speed-lookahead.js';
import {nativeMoveCarInboundUnitStorage} from '../src/unit-arrival-movement.js';
import {nativeCommitCarUnitStorage} from '../src/car-unit-pose-commit.js';
import {nativeTransportInventoryDeliveryByte,nativeTransportDeliveryProperties} from '../src/transport-delivery-properties.js';
import {nativeStaticUnitSoundAliases} from '../src/unit-sound-events.js';
import {sinkAdmission} from '../src/sink-admission.js';
import {nativeCompleteCoreTransaction} from '../src/core-transaction-completion.js';
import {nativeCompleteCarHandler} from '../src/transport-handler-completion.js';
import {nativeReleaseCarExternalRoute,nativeRemovePrivateCarQueue,nativeRemovePublicCarQueue,nativeDestroyCarActor} from '../src/car-actor-completion.js';
const bytes=p=>readFileSync(new URL('../'+p,import.meta.url)),json=p=>JSON.parse(bytes(p));
const registration=json('assets/rules/worker-registrations.json'),completion=json('assets/rules/home-completion.json'),initial=json('assets/rules/resource-init.json');
const arrivals=json('assets/rules/worker-arrivals.json');
const worker=json('tests/fixtures/native-worker-departure.json'),definitions={format:1,transports:{'66b91bdf':worker.prototype}};
const homeAsset='2c59d37e-e5bc6ecd',plant='b5923139-a8a8d19e';
function globalInventory(){
 const rules=[...Object.values(completion.rules),...Object.values(registration.rules),...Object.values(worker.rules),...Object.values(arrivals.rules)],properties=[completion.assets[homeAsset],arrivals.assets[plant]];
 const ids=[...new Set(rules.flatMap(r=>[...r.scopes.global.map(op=>op.resource),...r.fromBinOperations.filter(op=>op.sourceScopeIndex===3).map(op=>op.sourceResource),...r.propertyOperations.filter(op=>op.opId===14).flatMap(op=>properties.flatMap(p=>p.keyProperties[op.property.toString(16).padStart(8,'0')]?.slice(0,1)??[]))]))];
 return selectedGlobalBins(json('assets/rules/global-bins.json'),json('assets/regions/cape-trinity/1027-globals.json'),ids);
}
function workplace(global,flags=524288n){
 const {root}=createNativeUnitTree(json('assets/rules/secondary-units.json'),initial,plant);
 return singleConnectedUnitContext(root,{...arrivals.assets[plant],global,completeFloatProperties:true,completeKeyProperties:true,localFlags:flags,emitEvent:()=>{},unitSoundAliases:nativeStaticUnitSoundAliases(json('assets/rules/unit-sound-aliases.json'),plant),uiEventState:{suppressed:false,unitRef:{slot:11,stamp:19},selectedUnitRef:null}});
}

test('recovered workplace registration preserves actual attached roots, windows and zero-base property outputs',()=>{
 assert.equal(registration.initializationSha256,createHash('sha256').update(bytes('assets/rules/resource-init.json')).digest('hex'));
 assert.equal(Object.keys(registration.assets).length,86);assert.equal(Object.keys(registration.rules).length,8);
 assert.deepEqual(registration.assets[plant].map(b=>b.rule),['5ec841a2','1352cc9e']);
 assert.equal(registration.rules['31793811'].scopes.global[0].output,0);
 assert.equal(registration.rules['31793811'].propertyOperations.find(op=>op.opId===10).property,0x0dc1db39);
 for(const root of registration.roots){const global=globalInventory(),context=workplace(global),before=global.get(0xb1731656).amount;
  const result=runUnitRuleChain(registration.rules,root,context);
  assert.equal(result.trace.length,4);assert.equal(result.trace.at(-1).reason,'missing-dynamic-bin','native turbine has no worker contribution bins');
  assert.equal(context.local.get(0xb1731656).amount,7);assert.equal(global.get(0xb1731656).amount-before,7);
  const repeat=runUnitRuleChain(registration.rules,root,context);assert.equal(repeat.trace.length,2);assert.equal(global.get(0xb1731656).amount-before,7,'native one-shot gate prevents repeated capacity additions');
 }
 const global=globalInventory();assert.equal(runUnitRuleChain(registration.rules,'5ec841a2',workplace(global,0n)).trace.length,1);assert.equal(global.get(0xb1731656).amount,0,'closed workplace cannot register capacity');
});

test('native home completion and workplace registration supply a combined worker departure without hand-seeded worker or job amounts',()=>{
 const global=globalInventory(),properties=completion.assets[homeAsset];
 const flags=completion.sink['0a810f29'].reduce((value,bit,i)=>completion.sink['0a810f2a'][i]?value|(1n<<BigInt(bit)):value,0n);
 const context={...properties,completeFloatProperties:true,completeKeyProperties:true,local:initializeResourceBins(initial.assets[homeAsset]).bins,global,localFlags:flags,boundTransaction:null,emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 assert.equal(context.local.get(0xc34ce87f).amount,0);assert.equal(global.get(0xb1731656).amount,0);
 const targetContext=workplace(global);runUnitRuleChain(completion.rules,completion.root,context);runUnitRuleChain(registration.rules,'5ec841a2',targetContext);
 const pool=createWorkerTransactionQueue();
 // Explicit reachability boundary: this checks the genuine population and
 // capacity accounting, not route construction, actor motion or arrival.
 const result=runWorkerDeparture(worker.rules['751b1a2c'],context,{definitions,pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true,creation:{entryIndex:0,tick:50,position:[11,22,33]}});
 assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.applied,7);assert.equal(result.transactions.length,7);
 assert.equal(context.local.get(0xc34ce87f).amount,33);assert.equal(global.get(0xb1731656).amount,0);
 assert.equal(result.transactions.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0)+context.local.get(0xc34ce87f).amount,40);
 const started=[],defaults={position:commonAgentInitialPosition,direction:commonAgentInitialDirection},handlerState={records:new Map(),initialized:[],active:[],entries:[{count:0,ids:[]}]};
 const sinkTypes=new Map(worker.rules['751b1a2c'].transports.map((row,index)=>[row.sink,index]));
 const actorSource={defaults:{sourceReference:carActorSourceReference,routeOrigin:carActorResetRouteOrigin}},actors=new Map(),visualRegistrations=new Map(),sinkNotifications=new Map(),actorAllocations=[];
 const propertySource=json('assets/traffic/car-admission-properties.json'),shapeInputs=nativeCarShapeInputs(json('assets/rules/car-shape-properties.json'),['40e0c600:66b91bdf']);
 const shapes=nativeInitializeCarShapeTable({shapes:[]},1,shapeInputs.globalProperties,shapeInputs);
 const source=json('assets/traffic/unit-paths.json'),asset=source.assets[homeAsset],keys=Object.keys(source.pathDefinitions),registry=new Map(keys.map((key,index)=>[parseInt(key,16),index])),typeFor=key=>registry.get(key)??-1;
 const paths=nativeUnitPathProperties(source,asset.visualResource),admission=nativeCarAdmissionProperties(propertySource,'units',homeAsset,'visualResource');
 const unit={definitionId:77,instance2ac:9,flags204:0,properties:{get:key=>[0x0c907ce5,0x0c91dba7].includes(key)?admission.get(key):paths.get(key)},frame:{flags:2,scale:1,position:[100,-200,5],axes:[0,1,0,-1,0,0,0,0,1]},spawnPoints:new Map()};
 const scene=nativeBuildUnitPathGraph(paths,0xf44f784a,typeFor),carType=typeFor(0x03106c2e),laneDefinition=source.pathDefinitions['03106c2e'].properties;
 const unitPathState={identity30:0x54abdf8c,defaultConnectionType:carType,leftHandTraffic:false,roadRandom:{word:7},roadStyles:keys.map(()=>({laneCount:0,width:0,offset:0})),sourceStates:new Map(),waitingUpdates:[]};
 unitPathState.roadStyles[carType]={laneCount:laneDefinition['0bd81a2e'].value[0],width:laneDefinition['0bd81a2f'].value[0],offset:laneDefinition['0bd81a31'].value[0]};
 const reference=slot=>{const tx=pool.transactions.get(slot);return tx?{slot,stamp:tx.stamp}:null;},resolve=ref=>ref&&pool.transactions.get(ref.slot)?.stamp===ref.stamp?ref.slot:-1;
 const preparation={
  transactionUnit:(id,offset)=>{assert.equal(offset,8);assert.equal(pool.transactions.get(id).sourceUnit,7);return unit;},
  entryProperties:()=>nativeCarAdmissionProperties(propertySource,'entries','40e0c600:66b91bdf','simulation'),
  resolveEntry(){throw Error('No appearance override for this explicit unit flag state');},
  setSceneEntry(id,entry){const value=visualRegistrations.get(id)??{};value.entry=entry;visualRegistrations.set(id,value);},
  getActor:id=>actors.get(id),getOrCreateActor:id=>nativeGetOrCreateCarActor({actors},id,{constructorDefaults:{sourceReference:carActorSourceReference,routeOrigin:carActorConstructorRouteOrigin},allocateActorStorage:slot=>{actorAllocations.push(slot);return nativeAllocateCarActorStorage();}}),contextForSink(){throw Error('Fresh actor has no reservations');},reservationCounter(){throw Error('Fresh actor has no reservations');},notifyRouteChange(){throw Error('Fresh actor has no reservations');},
  transactionReference:reference,resolveTransactionReference:resolve,getBaseActor:id=>actors.get(id),resetBaseActor:actor=>nativeResetCarActor(actor,actorSource.defaults),shapeForEntry:entry=>shapes[entry],
  sinkForIndex:index=>{const identity=[...sinkTypes.keys()][index];return {identity,properties:nativeCarAdmissionProperties(propertySource,'sinks',identity.toString(16).padStart(8,'0'),'visual')};},
  transactionForId(){throw Error('Original W1 sink has no carried-budget Key');},resourceIdentity(){throw Error('Original W1 sink has no carried-budget Key');},
  registerVisual(id,entry,sink){visualRegistrations.set(id,{entry,sink});},notifySink(id,sink){sinkNotifications.set(id,sink);},
  transactionUnitIndex:(id,offset)=>{assert.equal(offset,16);return pool.transactions.get(id).sourceUnit;},visualUnitForIndex:index=>index===7?unit:null,
  consumeSpawnPose(value,sink){assert.equal(value,unit);return value.spawnPoints.get(sink)?.shift()??null;},
 };
 const core={busy:0,observers:[],handlers:[(id,tx)=>{
  handlerState.records.set(id,nativeConstructCommonAgent(defaults));
  nativeStartTransportHandler(handlerState,id,tx,{
   initializeCommon:(slot,transaction)=>nativeInitializeCarCommonAgent(handlerState,slot,transaction,{rule:worker.rules[tx.rule],definitionForEntry:()=>({maxSpeed:12,speedVariance:2}),sinkIndex:key=>sinkTypes.get(key)??-1,
    transactionReference:slot=>{const handle=pool.generations.handleAt(slot);return handle?{slot,stamp:parseInt(handle.slice(0,8),16)}:null;},
    resolveTransactionReference:ref=>ref&&pool.transactions.get(ref.slot)?.stamp===ref.stamp?ref.slot:-1}),
   resetCommon:slot=>nativeResetCommonAgent(handlerState,slot,defaults),requestRemoval:()=>{throw Error('All explicit startup inputs are available');},
   prepare:slot=>{nativePrepareStartingCar(handlerState,handlerState.records.get(slot),slot,preparation);started.push(pool.transactions.get(slot));}});
 }]};
 nativeDispatchTransactionQueue(pool.queue,{transactionStamp:id=>pool.transactions.get(id)?.stamp,unitStamp:()=>{throw Error('Worker startup does not inspect target-unit lifetime');},dispatch:[id=>nativeStartCoreTransaction(core,id,pool.transactions.get(id),{resolveHandler:key=>key===0x54abdf8c?0:-1}),...Array.from({length:3},()=>()=>{throw Error('Unexpected worker startup dispatch kind');})]});
 assert.deepEqual(started.map(tx=>tx.id),result.transactions.map(tx=>tx.id));assert.deepEqual(handlerState.active,started.map(tx=>tx.id));assert.equal(core.busy,0);assert.equal(pool.queue.length,0);assert.equal(pool.transactions.size,7,'startup does not retire carried workers');
 assert.deepEqual(actorAllocations,started.map(tx=>tx.id),'actual preparation creates each missing actor through the native constructor exactly once');
 for(const common of handlerState.records.values()){assert.equal(common.sinkIndex,0);assert.equal(common.entryIndex,0);assert.equal(common.elapsed,0);assert.deepEqual(common.position,[11,22,33]);assert.equal(common.candidates.length,4);}
 assert.equal(visualRegistrations.size,7);assert.equal(sinkNotifications.size,7);assert.equal(handlerState.entries[0].count,0,'no optional visual point was consumed in this controlled owner state');
 const providers={...preparation,unitPathState,unitForIndex:index=>index===7?unit:null,unitReference:()=>[7,19],resolveUnitScene:(reference,definition,instance)=>reference[0]===7&&reference[1]===19&&definition===77&&instance===9?scene:null,connectionTypeForKey:typeFor,getCommon:id=>handlerState.records.get(id),unitForReference:reference=>reference[0]===7&&reference[1]===19?unit:null};
 for(const tx of started){assert.equal(nativeCarAttachToSource(handlerState.records.get(tx.id),tx.id,7,-1,1,true,true,providers),true);assert.equal(actors.get(tx.id).flag5c,1,'original W1 visual-sink Boolean reached the actor');}
 const sourceState=unitPathState.sourceStates.get(7),queue=sourceState.pathRows[0].queues[1];
 assert.equal(queue.length,1);assert.equal(sourceState.waiting.length,6);assert.deepEqual(new Set([queue[0][4],...sourceState.waiting]),new Set(started.map(tx=>tx.id)));
 assert.ok(handlerState.records.get(queue[0][4]).position[0]>77);for(const id of sourceState.waiting)assert.deepEqual(handlerState.records.get(id).position,[0,0,-100000]);
 const record={agentId:queue[0][4],previousParameter:1,nextParameter:1,previousLane:.5,nextLane:.5},actor=actors.get(record.agentId),step={delta:Math.fround(.1),distance2a4:3};
 assert.deepEqual(actor.allocationPolicy,{format:1,id:nativeCarActorAllocationPolicy.id});
 assert.deepEqual(actor.rows.slice(1),Array.from({length:11},()=>[-1,0,0]),'the source constructor preserves the explicitly selected fresh host-zero backing bytes');
 assert.equal(nativeCarHasUsableRoute(actor),false,'fresh host-zero cache bytes are known but path words remain -1 until original route initialization');
 nativePrepareCarQueueRecord(step,record,0,1,{getActor:id=>actors.get(id)??null,getCommon:id=>handlerState.records.get(id)});
 assert.equal(record.agentId,queue[0][4],'the actual source-unit flag retains a fresh car before public-road routing');
 assert.ok(actor.field164>actor.field16c+3,'original acceleration/maximum speed feed the braking horizon');
 assert.equal(nativeCarUnitExitStopDistance(step,actor,record,scene,0,1),Math.fround(scene.pathSamples[0][9]-actor.field16c));
 nativePlanCarUnitQueue({...unitPathState,...step},[record],sourceState,unit,0,1,{getActor:id=>actors.get(id)??null,getCommon:id=>handlerState.records.get(id),resolveUnitSceneForUnit:(value,definition,instance)=>value===unit&&definition===77&&instance===9?scene:null});
 assert.equal(record.agentId,queue[0][4]);assert.equal(actor.flags&0x15,0x11,'native planner recognizes the outbound driveway endpoint');assert.equal(actor.targetSpeed,0);assert.equal(actor.speedChange,0,'stationary source car waits for its actual road-entry transition');
 assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40,'preparation, source admission and waiting preserve carried Sims');
 // Continue the same real carried worker through native outbound movement,
 // empty-road clearance, full actor re-preparation and road admission. The
 // road network is controlled, but its real destination counts now propagate
 // through the native context/query/selector/classifier/reservation pipeline.
 // It remains a test topology, not a captured city or a completed journey.
 const count=16,nodePositions=[[0,-240,5],[500,-240,5],...Array.from({length:7},(_,i)=>[500,100+i*100,5]),...Array.from({length:7},(_,i)=>[0,700-i*100,5])],roadGraph={pathSlots:Array(count).fill(0),paths:Array.from({length:count},(_,i)=>({nodes:[i,(i+1)%count],tangents:[-1,-1],ringNext:[((i+count-1)%count)*2+1,((i+1)%count)*2],nodeRecord:0})),nodePositions,tangents:[],tangentCount:0,nodeFirstEncoded:Array.from({length:count},(_,i)=>i*2),pathLengths:nodePositions.map((v,i)=>Math.hypot(...v.map((x,k)=>x-nodePositions[(i+1)%count][k]))),nodeSlots:[0],nodeKinds:[0]},roads=roadGraph.paths.map((_,path)=>({samples:nativeLaneCurveSamples(nativeGraphPathCurve(roadGraph,path)),queues:[[],[]]})),road=roads[0],costs=nativeRouteContextConstruct(),geometry={graph:roadGraph,nodes:new Map(),specialPaths:new Map(),transitions:[]},hasNodeRecord=node=>geometry.nodes.has(node),routeDefinitions={definitionCount:()=>1,getDefinition:()=>({properties:null}),getProperty:()=>{throw Error('No properties in the controlled road definition');}};
 nativeRouteContextConfigure(costs,{graph:roadGraph,definitions:routeDefinitions,pathWeights:[Array(count).fill(0),Array(count).fill(0)],allowedKinds:[1,0,0,0,0,0,0,0],modeByte:0,directionInput:0},null);nativeRouteContextResizeTables(costs,count,routeDefinitions);nativeRouteCostChangeCount(costs,7,0,7,{hasNodeRecord});nativeRouteCostProcess(costs,1000,{hasNodeRecord});assert.equal(costs.heap.entries.length,0);
 const routeContext={capacity30:7,distance78:0,routeState:costs,randomState:{word:19},hasNodeRecord,nodePathPredicate:()=>{throw Error('The controlled topology has no junction records');},isSpecialPath:path=>geometry.specialPaths.has(path),directional:[Array.from({length:count},(_,path)=>({count:path===7?7:0,records:path===7?[{key:0,parameter:.5}]:[]})),Array.from({length:count},()=>({count:0,records:[]}))],searching105:0},counter={directionByte:0,amount:0},routeEntries=[];
 const movement={...step,identity30:0x54abdf8c,leftHandTraffic:false,roadGraph,primary:roads,secondary:[{queues:[[],[]]}],nodeConnections:new Map(),pathStates:Array.from({length:count},()=>({flags:0})),pathProfiles:Array.from({length:count},()=>({styleIndex:0})),roadStyles:[{laneCount:3,width:3,offset:-4.5,variation:0}],laneIntervals:Array.from({length:count},()=>({minimum:[0,0,0,0],maximum:[1,1,1,1]})),random:{word:7},curveRandom:{word:19}};
 const routing={contextForSink:()=>routeContext,routeGeometry:geometry,reservationTarget:key=>{assert.equal(key,0);return {unitIndex:11,ruleIndex:0,capacity:7};},reservationCounter:key=>{assert.equal(key,0);return counter;},refreshContext:()=>{},sweepContext:(context,budget)=>{assert.equal(context,routeContext);nativeRouteCostProcess(costs,budget,{hasNodeRecord});},routeExtension:{getPathProperties:()=>null,getProperty:()=>{throw Error('No controlled path properties');}}};
 const raw=nativeCarQueueRecordView(queue[0]);Object.assign(raw,record);
 nativeMoveCarOutboundUnitStorage(movement,queue,0,{...preparation,...providers,...routing,notifyRouteChange:(context,path)=>{assert.equal(context,routeContext);assert.equal(path,7);},
  findViableRoad:()=>({segmentIndex:0,parameter:.25}),roadDirection:()=>0,
  initializeRoute(car,value,entry,path,direction,flag){const result=nativeInitializeCarRouteCache(movement,car,value,entry,path,direction,flag,routing);routeEntries.push({id:entry.agentId,path,direction,counter:counter.amount,reservations:structuredClone(car.reservations)});return result;},
  enqueue(car,entry,path,direction){const target=road.queues[direction],bits=n=>{const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,n,true);return v.getUint32(0,true);},result=nativeVehicleQueueInsertion({records:target,record:[bits(entry.previousParameter),bits(entry.nextParameter),bits(entry.previousLane),bits(entry.nextLane),entry.agentId],flags:car.flags,storedContext:car.backupEntry60,displayContext:handlerState.records.get(entry.agentId).entryIndex,pathIndex:path,pathFlags:0,contextIndex:-1});assert.deepEqual(result.sceneChanges,[]);car.flags=result.flags;if(result.inserted)target.push(result.record);},
  requestRemoval(){throw Error('A valid empty-road transfer must not remove this worker');},
 });
 assert.equal(raw.agentId,-1,'the source queue now carries the actual retirement marker');assert.equal(road.queues[0].length,1);assert.equal(road.queues[0][0][4],record.agentId);assert.equal(road.queues[1].length,0);assert.equal(sourceState.waiting.length,6);
 assert.equal(handlerState.records.get(record.agentId).queueIdentity,0);assert.equal(actor.flags&0x02020000,0x20000);assert.equal(actor.rows[0][0],0);assert.equal(actor.rows[1][0],0,'the entry curve overwrites row1 with the actual current path');assert.deepEqual(actor.rows.slice(2).map(row=>row[0]),Array.from({length:10},(_,i)=>(i+2)*2));assert.equal(routeEntries.length,2,'both native route initialization calls reached the reservation pipeline');
 assert.equal(nativeCarHasUsableRoute(actor),true);
 for(const entry of routeEntries){assert.deepEqual(entry.reservations,[{key:0,encodedPath:14,amount:1}]);assert.equal(entry.counter,1);}
 assert.deepEqual(actor.reservations,[],'native outbound movement releases the admission reservations before traversing its entry curve');assert.equal(counter.amount,0);assert.equal(actor.resourceBudget,1);
 let sourceReservationDistance=Math.fround(-actor.field16c);
 for(let path=0;path<=7;path++)sourceReservationDistance=Math.fround((nativeLaneDistanceAt(roads[path].samples,path===7?.5:1,0)-nativeLaneDistanceAt(roads[path].samples,path===0?actor.field17c:0,0))+sourceReservationDistance);
 assert.equal(actor.field1a0,sourceReservationDistance,'original727B80 adds real road-table distances to the fresh host-zero sample length; release preserves the acquired distance');
 const admitted=nativeCarQueueRecordView(road.queues[0][0]);nativePrepareCarQueueRecord(step,admitted,0,0,{getActor:id=>actors.get(id),getCommon:id=>handlerState.records.get(id),tryRetire:()=>{throw Error('The genuine route cache must survive normal planning');},requestRemoval:()=>{throw Error('A valid worker route must not be discarded');}});assert.equal(admitted.agentId,record.agentId);
 assert.ok(actor.curveSamples[9]>0);assert.deepEqual(actor.curve[0],handlerState.records.get(record.agentId).position);assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40,'the real building-to-road transfer preserves all carried workers');
 // Continue THIS carried worker through actual public planning and the raw
 // all-road movement/pose frame. The native obstruction body, destination
 // guards and complete speed lookahead now query this same controlled road
 // world. No numeric road-query answers are substituted. Normal-city table
 // production and journey ownership are not implemented by this test.
 const common=handlerState.records.get(record.agentId),beforePosition=[...common.position],beforeElapsed=common.elapsed,queryCalls=[];
 const publicPlanning={...routing,getActor:id=>actors.get(id),getCommon:id=>handlerState.records.get(id),routeGeometry:geometry,contextForSink:routing.contextForSink,
  pathSpeedLimit(path,direction,start,end,output){assert.equal(actor.targetSpeed,common.maxSpeed,'the original planner stored its genuine speed request before real lookahead');queryCalls.push('limit');nativeVehiclePathSpeedLimit(movement,path,direction,start,end,output);},
 };
 // Explicit controlled per-road limit data now flows through complete native
 // lookahead and the actual interval/key query, rather than a MAX callback.
 movement.speedLimits=[{key:1,value:2}];assert.ok(common.maxSpeed>2);
 for(const [path,road]of roads.entries()){road.speedRanges=path===0?[{key:1,start:0,end:1}]:[];road.pose={controls:nativeGraphPathCurve(roadGraph,path),handlerIdentity:0x54abdf8c,leftHandTraffic:false,laneWidth:3,laneOffset:-4.5,stoppedTimeLimit:5,orientationReference:vehicleOrientationReference,verticalFallback:vehicleVerticalFallback};}
 const delta=Math.fround(Math.min(.1,actor.curveSamples[9]/(common.maxSpeed*32)));
 let handoffAttempts=0,routeInitializations=0;
 const roadEntry={sampleTable:path=>roads[path].samples,getCommon:publicPlanning.getCommon,
  releaseCurve:()=>{throw Error('Entry flag17 does not release a flag10 turn curve');},chooseLane:()=>{throw Error('Native entry handoff preserves its lane');},shiftRoute:()=>{throw Error('This entry reinitializes its route');},advanceFurther:()=>{throw Error('Bounded entry overflow cannot cross the full remaining road');},
  exitSpecial(car,value){assert.equal(car,actor);assert.equal(value,common);nativeReleaseCarRouteReservations(car,value,{...routing,notifyRouteChange:()=>{throw Error('Entry movement already released the initial reservations');}});},
  initRoute(car,value,entry,path,direction,flag){routeInitializations++;assert.equal(car,actor);assert.equal(value,common);return nativeInitializeCarRouteCache(movement,car,value,entry,path,direction,flag,routing);},
  enqueue(path,direction,entry,car){handoffAttempts++;const target=roads[path].queues[direction],bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);},result=nativeVehicleQueueInsertion({records:target,record:[bits(entry.previousParameter),bits(entry.nextParameter),bits(entry.previousLane),bits(entry.nextLane),entry.agentId],flags:car.flags,storedContext:car.backupEntry60,displayContext:common.entryIndex,pathIndex:path,pathFlags:0,contextIndex:-1});assert.deepEqual(result.sceneChanges,[]);car.flags=result.flags;if(result.inserted)target.push(result.record);return result.inserted;},
 };
 const frame={primary:roads,secondary:movement.secondary,getAgent:id=>actors.get(id),getCommon:publicPlanning.getCommon,context:{roadEntry},prepare(){for(const [path,road]of roads.entries())for(const direction of[0,1]){for(const raw of road.queues[direction])nativePrepareCarQueueRecord({...step,delta},nativeCarQueueRecordView(raw),path,direction,publicPlanning);nativePlanCarRoadStorage({...movement,delta},road.queues[direction],path,direction,3,publicPlanning);}},retirement:{attempts:()=>{throw Error('A newly moving worker cannot expire in this bounded entry-curve composition');},drawIndex:()=>{throw Error('No retirement draw expected');},removeAgent:()=>{throw Error('No carried worker can be silently removed');}}};
 for(let i=0;i<8;i++){
  nativeVehicleStepRoadFrame(frame,delta);
  assert.equal(actor.field1a0,Math.fround(3.4028234663852886e38),'native entry17 destination guard overwrites the unknown distance before reading it');
  assert.ok(actor.currentSpeed>0&&actor.currentSpeed<=2);assert.equal(actor.targetSpeed,2,'actual lookahead reads the controlled road limit before movement');assert.ok(actor.field178>0&&actor.field178<1);assert.equal(actor.flags&0x20000,0x20000);assert.equal(admitted.agentId,record.agentId);
  assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);
 }
 assert.notDeepEqual(common.position,beforePosition,'the actual admitted worker advances in world space through native pose commits');assert.ok(common.elapsed>beforeElapsed);assert.deepEqual(queryCalls,Array(8).fill('limit'));assert.equal(pool.transactions.size,7);assert.equal(sourceState.waiting.length,6);
 let frames=8;
 while(actor.flags&0x20000){assert.ok(frames++<5000,'native entry movement must finish its genuine sampled curve');nativeVehicleStepRoadFrame(frame,delta);assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);}
 assert.equal(handoffAttempts,1);assert.equal(routeInitializations,1);assert.equal(road.queues[0].length,1,'native duplicate suppression retains the existing same-road record');assert.equal(admitted.agentId,record.agentId);assert.equal(common.queueIdentity,0);assert.ok(admitted.nextParameter>.27&&admitted.nextParameter<1);assert.equal(nativeCarHasUsableRoute(actor),true);assert.deepEqual(actor.reservations,[{key:0,encodedPath:14,amount:1}]);assert.equal(counter.amount,1);assert.equal(actor.resourceBudget,0);assert.equal(pool.transactions.size,7);assert.equal(sourceState.waiting.length,6);
 // Continue THIS carried worker with its acquired job reservation through
 // real public-road planning, lane admission/action, separate curve motion
 // and world pose. Basis vectors are explicit controlled topology inputs,
 // not assertions about the original executable's mutable initialization.
 movement.laneChangeBasis={origin:[0,0,0],direction:[1,0,0],lateral:[0,1,0]};
 const enteredAt=[...common.position],enteredParameter=admitted.nextParameter;
 let laneFrames=0,changing=false;
 while(actor.laneBytes[2]!==2||(actor.flags&0x3000)){
  assert.ok(laneFrames++<1000,'the native planner must finish its genuine rightward lane changes');
  nativeVehicleStepRoadFrame(frame,delta);changing||=!!(actor.flags&0x3000);
  assert.deepEqual(actor.reservations,[{key:0,encodedPath:14,amount:1}]);assert.equal(counter.amount,1);assert.equal(actor.resourceBudget,0);
  assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);
 }
 assert.ok(changing,'actual lane-change flags occur during the commute');assert.deepEqual(actor.laneBytes,[2,2,2]);assert.equal(actor.angle194,0);
 assert.ok(admitted.nextParameter>enteredParameter);assert.notDeepEqual(common.position,enteredAt);assert.equal(pool.transactions.size,7);assert.equal(sourceState.waiting.length,6);
 Object.assign(frame.context,{
  routePathAt:(car,id,index)=>nativeVehicleCachedPathAt(movement,car,id,index,publicPlanning),pathLength:path=>roadGraph.pathLengths[path],requiresCurveTransition:path=>nativeVehicleRequiresCurveTransition(geometry,path),
  curveTransition(){throw Error('The controlled road world has no registered special paths');},sampleTable:path=>roads[path].samples,
  shiftRoute:(car,entry,path,direction)=>nativeShiftCarRouteCache(movement,car,common,entry,path,direction,routing),enqueue:roadEntry.enqueue,
 });
 let roadFrames=0;
 while(common.queueIdentity===0){assert.ok(roadFrames++<10000,'the genuine ordinary-road journey must reach its next road');nativeVehicleStepRoadFrame(frame,delta);assert.equal(counter.amount,1);assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);}
 assert.equal(common.queueIdentity,2);assert.equal(admitted.agentId,-1,'source queue has its actual consumed marker until next cleanup');
 assert.equal(roads[1].queues[0].length,1);assert.equal(roads[1].queues[0][0][4],record.agentId);assert.equal(actor.rows[0][0],2,'the next road is authoritative after actual cache shift/refill');
 assert.equal(actor.reservations[0].key,0);assert.equal(pool.transactions.size,7);
 // The workplace uses its genuine extracted private graph and Boolean/path
 // metadata. A controlled placement puts it by the registered road target;
 // no successful attach/destination answer is supplied by the scenario.
 const targetAsset=source.assets[plant],targetPaths=nativeUnitPathProperties(source,targetAsset.visualResource),targetAdmission=nativeCarAdmissionProperties(propertySource,'units',plant,'visualResource');
 const targetUnit={definitionId:88,instance2ac:10,ruleInstances:[0],properties:{get:key=>[0x0d63733e,0x0c904c0b,0x0c907ce5,0x0c91dba7].includes(key)?targetAdmission.get(key):targetPaths.get(key)},frame:{flags:2,scale:1,position:[530,750,5],axes:[1,0,0,0,1,0,0,0,1]},spawnPoints:new Map()},targetScene=nativeBuildUnitPathGraph(targetPaths,0xf44f784a,typeFor);
 const registeredTarget={sinkIndex:0,unitIndex:11,ruleIndex:0,capacity:7};routing.reservationTarget=key=>{assert.equal(key,0);return registeredTarget;};
 // Public and private styles share one native registry. The controlled
 // three-lane avenue has its own index after the original private styles.
 const publicStyle=movement.roadStyles[0],publicStyleIndex=unitPathState.roadStyles.length;movement.roadStyles=[...unitPathState.roadStyles,publicStyle];for(const profile of movement.pathProfiles)profile.styleIndex=publicStyleIndex;
 const arrivalOwners={...preparation,...providers,...routing,
  unitForIndex:index=>index===11?targetUnit:index===7?unit:null,
  unitReference:index=>[index,19],
  resolveUnitScene:(reference,definition,instance)=>reference[0]===11&&reference[1]===19&&definition===88&&instance===10?targetScene:providers.resolveUnitScene(reference,definition,instance),
  unitForReference:reference=>reference[0]===11&&reference[1]===19?targetUnit:providers.unitForReference(reference),
 };
 arrivalOwners.enterTarget=(id,target)=>nativeCarEnterTargetUnit(handlerState.records.get(id),id,target,arrivalOwners);
 Object.assign(publicPlanning,{reservationTarget:routing.reservationTarget,unitForIndex:arrivalOwners.unitForIndex,sinkForIndex:arrivalOwners.sinkForIndex});
 frame.context.destination={state:movement,providers:arrivalOwners};
 let destinationFrames=0;
 while(!(actor.flags&0x400000)){
  assert.ok(destinationFrames++<20000,'the same worker must reach its registered workplace approach');nativeVehicleStepRoadFrame(frame,delta);
  assert.equal(counter.amount,1);assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);
 }
 assert.equal(common.queueIdentity,14);assert.deepEqual(actor.sourceReference,[11,19]);assert.equal(actor.sourceDefinition48,88);assert.equal(actor.sourceInstance54,10);
 assert.ok(actor.curveSamples[9]>0);assert.ok(actor.field178>=0&&actor.field178<1);assert.equal(actor.reservations[0].key,0);
 const approachingAt=[...common.position],approachProgress=actor.field178;
 for(let i=0;i<8;i++){nativeVehicleStepRoadFrame(frame,delta);assert.equal(actor.flags&0x400000,0x400000);assert.equal(counter.amount,1);assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);}
 assert.ok(actor.field178>approachProgress);assert.notDeepEqual(common.position,approachingAt);assert.equal(pool.transactions.size,7);
 // Source pose sees a consumed old-road marker on this handoff. The actual
 // zero-to-one retirement pass may draw it, but cannot retire a carried Sim.
 frame.retirement.attempts=()=>0;frame.retirement.drawIndex=limit=>{assert.equal(limit,1);return 0;};
 let incomingFrames=0;
 while(actor.flags&0x400000){assert.ok(incomingFrames++<2000,'the genuine incoming cubic must reach target-unit entry');nativeVehicleStepRoadFrame(frame,delta);assert.equal(counter.amount,1);}
 assert.equal(actor.flags&0x02000000,0x02000000);assert.equal(actor.target44,0);assert.deepEqual(actor.sourceReference,[11,19]);
 const targetQueues=unitPathState.sourceStates.get(11).pathRows.flatMap(row=>row.queues),targetRecord=targetQueues.flat().find(row=>row[4]===record.agentId);
 assert.ok(targetRecord,'the same worker now belongs to the actual workplace private queue');assert.equal(common.queueIdentity,-1,'native road removal clears its public queue identity');
 assert.equal(pool.transactions.size,7);assert.equal(counter.amount,1);assert.equal(actor.reservations.length,1);
 assert.equal(context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+tx.bins.get(0xc86636f4).amount,0),40);
 // Continue the SAME queue-owned worker through private planning/movement,
 // per-frame unit pose, actual eligibility/delivery and the original arrival
 // rule chain. Its transaction stays the source of the carried Sim.
 targetContext.simulating=true;Object.assign(targetUnit,{definitionIndex:0,activeByte:1,boundTransaction:-1,binChanges:0,deliveryRules:[{targetIndex:0,instanceIndex:0}]});
 Object.assign(core,{units:[],transactions:pool.transactions,transactionGenerations:[],unitState574:[],word17a0:0,word1904:0,status400:0,suppressDeferredByte:0,deferred:[],targetRecords:[registeredTarget],ruleObservers:[],deliveryObservers:[],stream:{write:()=>true}});core.units[11]=targetUnit;core.unitState574[11]=2;
 for(const tx of started)core.transactionGenerations[tx.id]=tx.stamp;
 const modes=json('assets/rules/transport-delivery-properties.json'),entry='40e0c600:66b91bdf',transferInventoryByte=nativeTransportInventoryDeliveryByte(nativeTransportDeliveryProperties(modes,entry,'simulation'),()=>nativeTransportDeliveryProperties(modes,entry,'visual')),workerSink=json('assets/rules/destinations.json').sinks['1bb6f93b'];assert.equal(transferInventoryByte,0);
 let arrivalResult;
 const bindArrival=()=>{const tx=pool.transactions.get(targetUnit.boundTransaction);assert.ok(tx);targetContext.boundTransaction=tx;targetContext.agent=tx.bins;return targetContext;};
 const coreDelivery={unitDefinition:index=>{assert.equal(index,0);return {deliveryBindings:[{sinkIndex:0,actionRuleIndex:0}]};},sinkDefinition:index=>{assert.equal(index,0);return workerSink;},transportDefinition:index=>{assert.equal(index,0);return {transferInventoryByte};},ruleDefinition:index=>{assert.equal(index,0);return arrivals.rules['79efca71'];},ruleEligible:(value,index,rule)=>{assert.equal(value,targetUnit);assert.equal(index,0);return countUnitRule(rule,bindArrival()).count>0;},executeUnitRule:(unit,instance)=>{assert.deepEqual([unit,instance],[11,0]);arrivalResult=runUnitRuleChain(arrivals.rules,'79efca71',bindArrival());},sinkCapacity:()=>sinkAdmission(workerSink,targetContext,0x54abdf8c).capacity};
 const notifications=[];
 Object.assign(arrivalOwners,{coreState:core,coreDelivery,notifyRouteChange:(value,path)=>{assert.equal(value,routeContext);notifications.push(path);},resolveUnitSceneForUnit:(value,definition,instance)=>value===targetUnit&&definition===88&&instance===10?targetScene:null});
 const inboundState={...unitPathState,delta,distance2a4:3},targetSource=unitPathState.sourceStates.get(11),conserved=()=>context.local.get(0xc34ce87f).amount+started.reduce((n,tx)=>n+(tx.bins.get(0xc86636f4)?.amount??0),0)+targetContext.local.get(0x6ccc3a0f).amount+targetContext.local.get(0x6106b1cb).amount;
 const deliveryStart=[...common.position];let deliveryFrames=0;
 while(!arrivalResult){
  assert.ok(deliveryFrames++<2000,'private movement must reach actual arrival');
  for(const[path,row]of targetSource.pathRows.entries())nativePlanCarUnitQueue(inboundState,row.queues[0].map(nativeCarQueueRecordView),targetSource,targetUnit,path,0,arrivalOwners);
  for(const[path,row]of targetSource.pathRows.entries())nativeMoveCarInboundUnitStorage(inboundState,row.queues[0],path,arrivalOwners);
  for(const[path,row]of targetSource.pathRows.entries())nativeCommitCarUnitStorage(inboundState,row.queues[0],path,0,arrivalOwners);
  assert.equal(conserved(),40,'movement and actual arrival conserve the SAME carried worker');
 }
 assert.notDeepEqual(common.position,deliveryStart);assert.equal(arrivalResult.trace[0].id,'79efca71');assert.equal(arrivalResult.trace.at(-1).nextRule,'00000000');
 assert.equal(targetContext.local.get(0x6ccc3a0f).amount,1);assert.equal(targetContext.local.get(0x6106b1cb).amount,0);assert.equal(targetContext.local.get(0x1fd156b6).amount,1);assert.equal(targetContext.local.get(0xb1731656).amount,6);
 assert.equal(pool.transactions.get(record.agentId).bins.get(0xc86636f4).amount,0);assert.equal(counter.amount,0);assert.equal(actor.reservations.length,0);assert.equal(actor.resourceBudget,1);assert.equal(registeredTarget.capacity,6);assert.equal(targetUnit.boundTransaction,-1);assert.ok(notifications.includes(7));
 assert.deepEqual(core.deferred,[{kind:1,transaction:record.agentId,stamp:pool.transactions.get(record.agentId).stamp,ruleIndex:-1,targetUnit:-1,targetStamp:0}]);assert.equal(pool.transactions.size,7,'delivery queues real deferred completion rather than deleting actors');
 assert.ok(targetQueues.flat().every(words=>words[4]!==record.agentId),'the consumed private queue record has a native negative marker');
 // Consume the ACTUAL deferred completion produced by that arrival, using
 // native handler cleanup, route release, actor/scene removal, common reset,
 // transaction reset and lifetime recycling. The six waiting Sims survive.
 const completed=[],waiting=[...sourceState.waiting],retiredTransaction=pool.transactions.get(record.agentId),routeManager={vehicleActors:actors,pendingIds:[],routeOrigin:actorSource.defaults.routeOrigin};
 handlerState.identity30=0x54abdf8c;
 const cleanup={...arrivalOwners,commonDefaults:defaults,actorDefaults:{sourceReference:carPrivateQueueResetReference},
  getActor:id=>actors.get(id)??null,
  releaseExternalRoute:(identity,id)=>nativeReleaseCarExternalRoute(routeManager,identity,id,arrivalOwners),
  removePrivateQueue:(id,queueIdentity)=>nativeRemovePrivateCarQueue(unitPathState,id,queueIdentity,cleanup),
  removePublicQueue:(id,queueIdentity)=>nativeRemovePublicCarQueue(movement,id,queueIdentity,cleanup),
  removeActor:id=>nativeDestroyCarActor({actors},id,cleanup),
  unregisterScene:id=>{assert.equal(actors.has(id),false,'scene unregistration follows native actor storage release');assert.equal(visualRegistrations.delete(id),true);sinkNotifications.delete(id);},
 };
 Object.assign(core,{transactionPool:pool.generations,completionHandlers:[id=>nativeCompleteCarHandler(handlerState,id,cleanup)],completionObservers:[(tx,id)=>{assert.equal(tx,retiredTransaction);assert.equal(tx.bins.get(0xc86636f4).amount,0);assert.equal(actors.has(id),false);assert.equal(core.busy,1);completed.push(id);}]});
 const completedQueue=nativeDispatchTransactionQueue(core.deferred,{transactionStamp:id=>core.transactionGenerations[id],unitStamp:()=>assert.fail('completion has no target stamp lookup'),dispatch:[()=>assert.fail('only the real arrival completion is queued'),id=>nativeCompleteCoreTransaction(core,id,{transactionDefaults:{position:coreTransactionResetPosition,binIndexSize:1}}),()=>assert.fail(),()=>assert.fail()]});
 assert.deepEqual(completed,[record.agentId]);assert.equal(completedQueue.trace[0].dispatched,true);assert.equal(core.deferred.length,0);assert.equal(core.busy,0);
 assert.equal(pool.transactions.size,6);assert.equal(pool.generations.handleAt(record.agentId),null);assert.equal(core.transactionGenerations[record.agentId],1);assert.equal(retiredTransaction.handlerIndex,-1);assert.equal(retiredTransaction.bins.bins.size,0);
 assert.equal(actors.size,6);assert.equal(visualRegistrations.size,6);assert.equal(sinkNotifications.size,6);assert.equal(handlerState.active.filter(id=>id>=0).length,6);assert.equal(handlerState.initialized.includes(record.agentId),false);assert.deepEqual(sourceState.waiting,waiting);
 assert.equal(common.sinkIndex,-1);assert.equal(common.entryIndex,-1);assert.equal(common.queueIdentity,-1);assert.equal(counter.amount,0);assert.equal(conserved(),40,'actual deferred actor/transaction retirement preserves every Sim');
 assert.equal(actorAllocations.length,7,'movement, re-preparation and cleanup preserve actor identity without recreating live cars');
 // Normal-city scheduling/model/render ownership and durable save/offline
 // replay remain independent integration work.
});
