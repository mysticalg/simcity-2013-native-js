import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph,nativeWorkerRoadMovement} from '../src/native-worker-roads.js';
import {nativeCompactAndSortCarQueues,nativePrepareCarRoadPrefix} from '../src/car-world-prefix.js';
import {nativeVehicleCommitRoadPoses} from '../src/vehicle-pose-commit.js';
import {nativeGraphPathCurve} from '../src/graph-construction.js';
import {nativeGraphConnectedPaths} from '../src/graph-path-ring.js';
import {nativeRouteContextConstruct,nativeRouteContextConfigure} from '../src/route-context-setup.js';
import {nativeRouteContextResizeTables} from '../src/route-context-tables.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),logical=json('assets/rules/road-definition-properties.json'),pathProperties=json('assets/traffic/worker-road-properties.json'),traffic=json('assets/roads/traffic-runtime.json');
const roads=[{id:71,sourceEntry:0x0984f4ed,a:{x:-50,y:0},b:{x:50,y:0}},{id:84,sourceEntry:0x22a85851,a:{x:0,y:-50},b:{x:0,y:50}}];
test('explicit persisted internal mapping covers108visual and46genuine logical fallbacks without object-key ordinals',()=>{
 const first=nativeWorkerRoadRegistry(logical,pathProperties),reordered={...logical,definitions:Object.fromEntries(Object.entries(logical.definitions).reverse())},second=nativeWorkerRoadRegistry(reordered,pathProperties,first.mapping);
 assert.equal(first.mapping.identities.length,154);assert.deepEqual(second.mapping,first.mapping);assert.equal(Object.values(pathProperties.bindings).filter(row=>row.logicalFallback).length,46);
 assert.equal(first.kindFor(0x03106c2e),first.mapping.identities.indexOf(0x03106c2e));
 assert.deepEqual(second.registry.families,first.registry.families);assert.throws(()=>nativeWorkerRoadRegistry(logical,pathProperties,{...first.mapping,identities:[...first.mapping.identities].reverse()}),/mapping differs/);
 assert.throws(()=>first.kindFor(0xdeadbeef),/Unregistered/);
});
test('real crossed city segments create original incidence topology, source kinds and native nearest-curve results',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties),world=nativeWorkerRoadGraph(roads,registration,traffic,()=>7);
 assert.equal(world.graph.paths.length,4);assert.equal(world.graph.nodePositions.length,5);
 const center=world.graph.nodePositions.findIndex(p=>p[0]===0&&p[1]===0);assert.equal(nativeGraphConnectedPaths(world.graph,center,4).count,4);
 for(const[path,owner]of world.pathSources.entries())assert.equal(world.graph.nodeKinds[world.graph.paths[path].nodeRecord],registration.kindFor(owner.sourceEntry));
 const mask=world.maskForTransport({pathFilterKnown:true,pathFilter:null,handler:0x54abdf8c}),hit=world.nearest([20,5,7],20,mask);assert.equal(world.pathSources[hit.segmentIndex].roadId,71);assert.equal(hit.distanceSquared,25);assert.equal(hit.parameter,Math.fround(.4));
 assert.deepEqual(world.styles.filter(Boolean).map(row=>[row.laneCount,row.width,row.offset]),[[1,4.5,.5],[2,Math.fround(3.2),0]]);
 assert.equal(world.profiles[0].styleIndex,registration.kindFor(0x0984f4ed));assert.equal(world.profiles[2].styleIndex,registration.kindFor(0x22a85851));
 assert.equal(world.coverage.junctionRecords,false);assert.equal(Object.hasOwn(world,'laneIntervals'),false);assert.equal(Object.hasOwn(world,'pathWeights'),false);
 const route=nativeRouteContextConstruct();nativeRouteContextConfigure(route,{graph:world.graph,definitions:registration.definitions,pathWeights:[[],[]],allowedKinds:mask,modeByte:0,directionInput:0},null);nativeRouteContextResizeTables(route,4,registration.definitions);assert.deepEqual(route.pathFlags,[1,1,1,1]);
});
test('pedestrians share real topology and receive their own installed lane geometry',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties),world=nativeWorkerRoadGraph(roads,registration,traffic,()=>7,0xe7565405);
 assert.equal(world.graph.paths.length,4);assert.deepEqual(world.styles.filter(Boolean).map(row=>[row.laneCount,row.width,row.offset]),[[1,4,8],[1,3,9]]);assert.equal(world.coverage.handler,0xe7565405);
});
test('unknown, overlapping and degenerate roads cannot quietly become default-kind traffic paths',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties),build=items=>nativeWorkerRoadGraph(items,registration,traffic,()=>7);
 assert.throws(()=>build([{...roads[0],sourceEntry:0xdeadbeef}]),/metadata unavailable/);
 assert.throws(()=>build([{...roads[0],sourceEntry:undefined}]),/identity required/);
 assert.throws(()=>build([roads[0],{...roads[0],id:85}]),/merge ownership/);
 assert.throws(()=>build([{...roads[0],b:roads[0].a}]),/Degenerate/);
 assert.throws(()=>build([{...roads[0],id:71},roads[0]]),/unique/);
});

test('actual city path storage supplies parallel secondary rows and consumes explicit pose inputs through source queue preparation and pose commit',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties);
 const world=nativeWorkerRoadGraph([roads[0]],registration,traffic,()=>7);
 assert.equal(world.secondary.length,world.primary.length);
 assert.deepEqual(world.secondary[0],{queues:[[],[]],pendingPaths:[[],[]]});
 const configuration={handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0]};
 const movement=nativeWorkerRoadMovement(world,configuration);
 assert.equal(movement.roadGraph,world.graph);assert.equal(movement.primary,world.primary);assert.equal(movement.secondary,world.secondary);
 assert.equal(movement.roadStyles,world.styles);assert.equal(movement.pathProfiles,world.profiles);
 assert.deepEqual(world.primary[0].pose.controls,nativeGraphPathCurve(world.graph,0));
 assert.equal(world.primary[0].pose.laneWidth,4.5);assert.equal(world.primary[0].pose.laneOffset,.5);
 const privateState={sourceStates:new Map()};
 nativeCompactAndSortCarQueues(movement,privateState);
 nativePrepareCarRoadPrefix(movement,{});
 const common={position:[0,0,0],direction:[0,0,0]},agent={flags:2,angle194:0,angle1a4:3,stoppedTime:0};
 const record={previousParameter:0,nextParameter:.5,previousLane:0,nextLane:0,agentId:0};
 assert.equal(nativeVehicleCommitRoadPoses({...world.primary[0].pose,direction:0,records:[record],getAgent:()=>agent,getCommon:()=>common}),true);
 assert.deepEqual(common.position,[0,-.5,7]);assert.deepEqual(common.direction,[100,0,0]);assert.equal(record.previousParameter,.5);
 assert.equal(Object.hasOwn(movement,'laneIntervals'),false);assert.equal(Object.hasOwn(movement,'pathWeights'),false);
 configuration.orientationReference[0]=99;assert.deepEqual(world.primary[0].pose.orientationReference,[0,0,1]);
});

test('pose binding rejects absent protected inputs and mismatched registered handlers before altering any road',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties),world=nativeWorkerRoadGraph(roads,registration,traffic,()=>7);
 const configuration={handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0]};
 for(const change of [value=>delete value.orientationReference,value=>delete value.stoppedTimeLimit,value=>value.handlerIdentity=0xe7565405,value=>value.verticalFallback[1]=NaN]){
  const value=structuredClone(configuration);change(value);assert.throws(()=>nativeWorkerRoadMovement(world,value),/explicit original pose/);
  assert.ok(world.primary.every(road=>!Object.hasOwn(road,'pose')));
 }
});

test('the actual node manager supplies no-node lane bounds and the original vehicle distance during movement binding',()=>{
 const registration=nativeWorkerRoadRegistry(logical,pathProperties),world=nativeWorkerRoadGraph([roads[0]],registration,traffic,()=>7);
 const configuration={handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0],routeGeometry:{graph:world.graph,nodes:new Map()}};
 const movement=nativeWorkerRoadMovement(world,configuration);
 assert.equal(movement.distance2a4,3);
 assert.deepEqual(movement.laneIntervals,[{minimum:[0,0,0,0],maximum:[1,1,1,1],oppositeMinimum:[0,0,0,0],oppositeMaximum:[1,1,1,1],crossingMasks:[[0,0,0,0],[0,0,0,0]]}]);
 const pose=world.primary[0].pose;
 configuration.routeGeometry.nodes.set(world.graph.paths[0].nodes[0],{});
 assert.throws(()=>nativeWorkerRoadMovement(world,configuration),/node-edge property container/);
 assert.equal(world.primary[0].pose,pose);
});
