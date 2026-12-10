import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativePedestrianWorld} from '../src/native-pedestrian-world.js';
import {createWorkerTransactionQueue} from '../src/worker-departures.js';
import {runWorkerPedestrianDeparture} from '../src/worker-pedestrian-departures.js';
import {ResourceBins} from '../src/bin-rules.js';
import {nativeWorkerRoadRegistry,nativeWorkerUnitPathStyles} from '../src/native-worker-roads.js';
import {nativeBuildUnitPathGraph,nativeUnitPathProperties} from '../src/unit-path-loader.js';
import {nativeSetPedestrianDefaultConnection} from '../src/pedestrian-handler-configuration.js';
import {nativeCarShapeInputs,nativeInitializeCarShapeTable} from '../src/car-shape-table.js';
import {nativePedestrianOptionTable} from '../src/pedestrian-appearance-selection.js';
import {nativePedestrianPrivateBoundary} from '../src/pedestrian-private-boundary.js';
import {nativePedestrianPathWidth} from '../src/pedestrian-path-dimensions.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {vehicleSceneZeroReference,vehicleSceneInitialPosition,vehicleSceneInitialRotation} from '../src/vehicle-render-runtime.js';
import {nativePreparePrivatePedestrianProfiles,nativeCompactPrivatePedestrianQueues,nativeMovePrivatePedestrianQueues} from '../src/pedestrian-private-world.js';

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const departure=json('tests/fixtures/native-pedestrian-worker-departure.json');

function setup(){
 const source=departure.cases.find(row=>row.eligible&&row.applied===1),rule=departure.rules[source.rule];
 const bins=rows=>new ResourceBins(rows.map(row=>[row.resource,row.amount,row.capacity]));
 const context={local:bins(source.initialLocal),global:bins(source.initialGlobal),completeFloatProperties:true,
  floatProperties:{},emitEvent:()=>{},uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 const pool=createWorkerTransactionQueue();
 const result=runWorkerPedestrianDeparture(rule,context,{definitions:{format:1,transports:{'8e375d1c':departure.prototype}},
  pool,sourceUnit:7,sourceStamp:19,sourceRuleIndex:0,canReach:()=>true,
  creation:{entryIndex:0,tick:50,position:[100,200,3]}});
 const core={transactions:pool.transactions,deferred:pool.queue,transactionGenerations:[]};
 for(const transaction of result.transactions)core.transactionGenerations[transaction.id]=transaction.stamp;
 const paths=json('assets/traffic/unit-paths.json');
 const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
 const asset=paths.assets['2c59d37e-e5bc6ecd'];
 const graphScene=nativeBuildUnitPathGraph(nativeUnitPathProperties(paths,asset.visualResource),0,key=>registration.kindFor(key));
 const unit={definitionId:0x2c59d37e,instance2ac:0,properties:nativeUnitPathProperties(paths,asset.unitResource),
  frame:{flags:0,scale:1,position:[100,200,3],axes:[1,0,0,0,1,0,0,0,1]}};
 const unitPathState={sourceStates:new Map(),defaultConnectionType:-1};
 nativeSetPedestrianDefaultConnection(unitPathState,key=>registration.kindFor(key));
 const shapeCatalog=json('assets/rules/car-shape-properties.json'),entryKeys=['40e0c600:8e375d1c'];
 const inputs=nativeCarShapeInputs(shapeCatalog,entryKeys);
 const shapes=nativeInitializeCarShapeTable({shapes:[]},1,inputs.globalProperties,inputs);
 const entry=shapeCatalog.entries[entryKeys[0]],entryDefinitions=[{maxSpeed:entry.maxSpeed.value,speedVariance:entry.speedVariance.value}];
 const sinkIds=[...new Set(rule.transports.map(row=>row.sink))],removed=[];
 const valid=reference=>reference[0]===7&&reference[1]===19;
 const owners={requestRemoval:id=>removed.push(id),fallbackAdmission:()=>false,transactionUnitIndex:()=>7,
  unitForIndex:id=>id===7?unit:null,unitForReference:reference=>valid(reference)?unit:null,
  unitReference:id=>{assert.equal(id,7);return [7,19];},unitReferenceIndex:reference=>valid(reference)?7:-1,
  resolveUnitScene:()=>graphScene,resolveUnitSceneForUnit:()=>graphScene,
  sinkForIndex:index=>({identity:sinkIds[index],properties:null}),connectionTypeForKey:key=>registration.kindFor(key),
  definitionCount:()=>registration.mapping.identities.length,definitionForKind:index=>registration.registry.definitions[index],
  isUnitValid:id=>id===7,
 };
 const catalog=json('assets/pedestrians/catalog.json'),transport=catalog.transports['8e375d1c'];
 const scene={entries:[{frame:{flags:0,revision:0,position:[0,0,0],scale:1,rotation:[1,0,0,0,1,0,0,0,1]},
  options:nativePedestrianOptionTable(catalog.appearances[transport.appearance].properties)}],
  visualRows:new Map(),clock:()=>2,
  runtime:{zeroDirectionReference:vehicleSceneZeroReference,sceneInitialPosition:vehicleSceneInitialPosition,sceneInitialRotation:vehicleSceneInitialRotation},
  afterSubmit:()=>{},
 };
 const world=new NativePedestrianWorld({core,pool,rules:departure.rules,entryDefinitions,shapes,sinkIds,
  random:{word:123},roadRandom:{word:12345},unitPathState,
  roadStyles:nativeWorkerUnitPathStyles(registration,paths,Array(registration.mapping.identities.length).fill(null),0xe7565405),
  publicProfiles:[],targets:[],owners,scene});
 return {world,result,scene,removed,context,pool,unit,core,graphScene};
}

test('original private frame owners advance an accounted walker through its installed path with genuine steering',()=>{
 const {world,result,scene}=setup(),transaction=result.transactions[0];world.start(transaction.id,transaction);world.admit(transaction.id,7);
 scene.visualRows.set(transaction.id,{field0:12345});
 const common=world.handler.records.get(transaction.id),start=common.position.slice(),actor=world.actors.get(transaction.id),source=world.unitPathState.sourceStates.get(7);
 assert.equal(source.motionMode,3);assert.deepEqual(source.metadata,[]);
 for(let i=0;i<12;i++){
  nativePreparePrivatePedestrianProfiles(world);nativeCompactPrivatePedestrianQueues(world);nativeMovePrivatePedestrianQueues(world,1/30);world.commitPrivatePoses();
 }
 assert.notDeepEqual(common.position,start);assert.ok(common.elapsed>0);assert.ok(Number.isFinite(actor.acceleration70));assert.ok(world.pedestrianScene().outputs.some(row=>row.id===transaction.id));
});

test('walker completion removes its real private row and actor through83BE10 without Vehicle reservations',()=>{
 const {world,result,pool}=setup(),transaction=result.transactions[0];world.start(transaction.id,transaction);world.admit(transaction.id,7);
 const common=world.handler.records.get(transaction.id),actor=world.actors.get(transaction.id),source=world.unitPathState.sourceStates.get(7),path=common.queueIdentity>>1,direction=common.queueIdentity&1;
 assert.equal('reservations' in actor,false);world.completeHandler(transaction.id);
 assert.equal(world.actors.has(transaction.id),false);assert.ok(source.pathRows[path].queues[direction].some(row=>row[4]===0xffffffff));
 assert.deepEqual(actor.sourceReference,[0xffffffff,0xffffffff]);assert.deepEqual(world.entries[0].ids,[-1]);assert.deepEqual(world.handler.active,[-1]);assert.deepEqual(world.handler.initialized,[]);
 assert.equal(common.sinkIndex,-1);assert.equal(common.queueIdentity,-1);assert.equal(common.elapsed,0);assert.equal(pool.transactions.has(transaction.id),true);
});

test('accounted worker departure starts a real walker and admits it to the installed home path before registered scene output',()=>{
 const {world,result,scene,removed,pool}=setup(),transaction=result.transactions[0];
 assert.equal(result.applied,1);assert.equal(world.pedestrianScene(),null);
 assert.equal(world.start(transaction.id,transaction).started,true);
 assert.deepEqual(world.handler.active,[transaction.id]);assert.equal(world.actors.size,1);
 assert.equal(world.pedestrianScene(),null);
 assert.equal(world.admit(transaction.id,7).admitted,true);
 const common=world.handler.records.get(transaction.id),actor=world.actors.get(transaction.id);
 assert.equal(world.activeCount,1);assert.equal(world.entries[0].count,1);assert.deepEqual(world.entries[0].ids,[transaction.id]);
 assert.deepEqual(actor.sourceReference,[7,19]);assert.ok(actor.maxSpeed144>0);assert.ok(common.queueIdentity>=0);
 const row=world.unitPathState.sourceStates.get(7).pathRows[common.queueIdentity>>1].queues[common.queueIdentity&1][0];
 assert.equal(row[4],transaction.id);assert.deepEqual(removed,[]);
 assert.throws(()=>world.pedestrianScene(),/transaction-observed/);
 // The actual graphics observer owns these bits. The fixed test value is a
 // controlled observer boundary, never a production random initialization.
 scene.visualRows.set(transaction.id,{field0:0x12345678});
 const random=world.random.word,roadRandom=world.roadRandom.word,before=structuredClone([...pool.transactions].map(([id,tx])=>[id,tx.stamp,[...tx.bins.bins]]));
 const output=world.pedestrianScene();assert.equal(output.outputs.length,1);assert.equal(output.animationClock,2);
 assert.equal(output.outputs[0].id,transaction.id);assert.equal(output.outputs[0].matrix.length,16);
 assert.ok(output.outputs[0].modelFlag>0n);assert.equal(typeof output.outputs[0].simInfo,'number');
 assert.deepEqual(world.pedestrianScene(),output);assert.equal(world.random.word,random);assert.equal(world.roadRandom.word,roadRandom);
 assert.deepEqual([...pool.transactions].map(([id,tx])=>[id,tx.stamp,[...tx.bins.bins]]),before);
});

test('private pose consumer commits a caller-owned pending cursor into the same registered common record',()=>{
 const {world,result}=setup(),transaction=result.transactions[0];world.start(transaction.id,transaction);world.admit(transaction.id,7);
 const common=world.handler.records.get(transaction.id),position=common.position,source=world.unitPathState.sourceStates.get(7),raw=source.pathRows[common.queueIdentity>>1].queues[common.queueIdentity&1][0],record=nativeCarQueueRecordView(raw),before=[...position];
 record.nextParameter=Math.fround(.75);
 assert.equal(world.commitPrivatePoses(),1);assert.equal(common.position,position);assert.notDeepEqual(position,before);
 assert.equal(record.previousParameter,record.nextParameter);
});

test('the owned mode3 step moves an accounted walker along its installed private curve and commits the same common pose',()=>{
 const {world,result,graphScene}=setup(),transaction=result.transactions[0];
 world.start(transaction.id,transaction);world.admit(transaction.id,7);
 const actor=world.actors.get(transaction.id),common=world.handler.records.get(transaction.id);
 // 74e690 supplies this actual queue ordinal before74e0c0. This composition
 // uses the recovered force producer and the pinned original runtime tuning.
 actor.queueIndex6c=0;
 const source=world.unitPathState.sourceStates.get(7),path=actor.encodedPath88>>1;
 const record=world.privateMotionRecord(actor),beforePosition=[...common.position],beforeParameter=record.previousParameter;
 const width=nativePedestrianPathWidth({styles:world.roadStyles,
  definitionCount:world.providers.definitionCount,definitionForKind:world.providers.definitionForKind},actor,source.pathRows[path].ownerType);
 const motion={motionMode:()=>3,
  integrationOwners:()=>({length:graphScene.graph.pathLengths[path],width,profile:null,
   boundary:(actual,actualPath,direction)=>nativePedestrianPrivateBoundary(common,actor,actual,actualPath,direction,{graphForActor:()=>graphScene.graph}),
  }),
 };
 assert.equal(world.stepPrivateRecord(transaction.id,.05,motion),0);
 assert.ok(record.nextParameter<beforeParameter);assert.equal(record.previousParameter,beforeParameter);
 assert.equal(world.commitPrivatePoses(),1);assert.notDeepEqual(common.position,beforePosition);
 assert.equal(record.previousParameter,record.nextParameter);
 assert.equal(source.pathRows[path].queues[actor.encodedPath88&1][0][4],transaction.id);
});

test('pending handler frame uses the current transaction source and attaches before its supplied movement owner',()=>{
 const {world,result}=setup(),transaction=result.transactions[0],events=[];world.start(transaction.id,transaction);
 const frame={state:{registryRevision:0,maskRefreshPending:false},privateSourcesDirty:()=>false,
  refreshPrivateSources:()=>events.push('private'),routeRegistryRevision:()=>0,
  refreshRouteContexts:()=>events.push('routes'),refreshMasks:()=>events.push('masks'),
  processContextChanges:()=>events.push('contexts'),move:(owner,delta)=>{assert.equal(owner,world);assert.equal(delta,Math.fround(.1));assert.equal(world.activeCount,1);assert.equal(world.handler.active.length,0);events.push('move');},
  afterMove:()=>events.push('after'),
 };
 assert.equal(world.update(.1,frame).pendingVisited,1);assert.deepEqual(events,['contexts','move','after']);
});

test('foreign transactions and missing frame owners cannot consume pending starts',()=>{
 const {world,result}=setup(),transaction=result.transactions[0];
 assert.throws(()=>world.start(transaction.id,{...transaction}),/shared-core/);
 world.start(transaction.id,transaction);assert.throws(()=>world.update(.1,{}),/frame/);assert.deepEqual(world.handler.active,[transaction.id]);
 assert.equal(world.unitPathState.sourceStates.size,0);
});
