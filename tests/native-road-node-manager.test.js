import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadManagerNodeDecision,nativeBuildSimpleRoadNodeManager,nativeRoadNodeDefinitionProviders,nativeBuildRoadNodeManager,nativeRoadNodeProfiles} from '../src/native-road-node-manager.js';
import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph,nativeWorkerRoadMovement} from '../src/native-worker-roads.js';
import {nativeVehicleClassifyPath,nativeVehicleNodeTransitionByte} from '../src/vehicle-route-geometry.js';
import {nativeCarNodeConnectionKind} from '../src/car-road-clearance.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));

test('fresh-manager node decisions match all8whole original refresh traces over actual incidence rings',()=>{
 const fixture=json('tests/fixtures/native-road-node-eligibility.json');assert.equal(fixture.cases.length,8);
 for(const {input,events}of fixture.cases){
  const graph=nativeGraphConstruct(),points=nativeGraphAddPoints(graph,[[0,0,0],...Array.from({length:input.arms},(_,i)=>[100*Math.cos(i*Math.PI/2),100*Math.sin(i*Math.PI/2),0])]);
  for(let index=0;index<input.arms;index++)nativeGraphAddPolyline(graph,index,[points[0],points[index+1]]);
  //Two source predicates return controlled results through actual definition
  //keys and endpoint tangents, rather than replacing the ring traversal.
  if(input.arms===2){
   const second=graph.paths[1],tangent=graph.tangents[second.tangents[0]];
   tangent[0]=input.candidate?0:-100;tangent[1]=input.candidate?100:0;
  }
  const providers={getDefinitions:()=>({get:()=>({properties:new Map([[0x0ea241ea,{type:32,flags:0,value:[7,0,0]}]])})}),excludedKinds:()=>Array(8).fill(0)};
  const decisions=graph.pointSlots.map((_,node)=>[nativeRoadManagerNodeDecision(graph,node,providers),node]);
  assert.deepEqual(decisions,events.filter(event=>event[0]!=='candidate').map(([method,node])=>[method,node]));
 }
});

test('a genuine isolated city road proves node-record absence before binding full source lane intervals',()=>{
 const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
 const world=nativeWorkerRoadGraph([{id:1,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:500,y:0}}],registration,json('assets/roads/traffic-runtime.json'),()=>0);
 const geometry=nativeBuildSimpleRoadNodeManager(world.graph,{});
 const movement=nativeWorkerRoadMovement(world,{handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0],routeGeometry:geometry});
 assert.equal(geometry.graph,world.graph);assert.equal(geometry.nodes.size,0);assert.deepEqual(movement.laneIntervals,[{minimum:[0,0,0,0],maximum:[1,1,1,1],oppositeMinimum:[0,0,0,0],oppositeMaximum:[1,1,1,1],crossingMasks:[[0,0,0,0],[0,0,0,0]]}]);
});

test('a crossing requires genuine node boundary construction before an empty manager can be returned',()=>{
 const graph=nativeGraphConstruct(),points=nativeGraphAddPoints(graph,[[0,0,0],[100,0,0],[0,100,0],[-100,0,0]]);
 for(let index=1;index<points.length;index++)nativeGraphAddPolyline(graph,0,[points[0],points[index]]);
 assert.throws(()=>nativeBuildSimpleRoadNodeManager(graph,{}),/boundary construction/);
});

test('installed effective road compatibility Keys establish a genuine straight continuation and reject a right-angle node',()=>{
 const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
 const properties=json('assets/traffic/road-node-properties.json');
 assert.equal(Object.keys(properties.definitions).length,154);assert.equal(Object.values(properties.bindings).filter(row=>row.logicalFallback).length,46);
 const providers={...nativeRoadNodeDefinitionProviders(registration,properties),excludedKinds:()=>Array(8).fill(0)};
 const roads=[{id:1,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:100,y:0}},{id:2,sourceEntry:0x0984f4ed,a:{x:100,y:0},b:{x:200,y:0}}];
 const straight=nativeWorkerRoadGraph(roads,registration,json('assets/roads/traffic-runtime.json'),()=>0);
 assert.equal(nativeBuildSimpleRoadNodeManager(straight.graph,providers).nodes.size,0);
 const corner=nativeWorkerRoadGraph([roads[0],{...roads[1],b:{x:100,y:100}}],registration,json('assets/roads/traffic-runtime.json'),()=>0);
 assert.throws(()=>nativeBuildSimpleRoadNodeManager(corner.graph,providers),/boundary construction/);
 const registry=providers.getDefinitions();
 assert.deepEqual(registry.get(registration.kindFor(0x0984f4ed)).properties.get(0x0ea241ea),properties.definitions['0984f4ed']['0ea241ea']);
 assert.throws(()=>registry.get(0).properties.get(0xdeadbeef),/not been recovered/);
});

test('actual installed city roads construct two/three/four-arm managers and source-trimmed movement intervals',()=>{
 const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
 const traffic=json('assets/roads/traffic-runtime.json'),providers={...nativeRoadNodeDefinitionProviders(registration,json('assets/traffic/road-node-properties.json')),excludedKinds:()=>Array(8).fill(0)};
 const definitions=providers.getDefinitions(),profiles=nativeRoadNodeProfiles(registration,json('assets/traffic/road-node-properties.json'));
 const roads=[{id:1,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:200,y:0}},{id:2,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:0,y:200}},{id:3,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:-200,y:0}},{id:4,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:0,y:-200}}];
 for(const count of[2,3,4]){
  const world=nativeWorkerRoadGraph(roads.slice(0,count),registration,traffic,()=>0),geometry=nativeBuildRoadNodeManager(world.graph,providers,{definitions,profiles,leftHandTraffic:false});
  assert.equal(geometry.nodes.size,1);assert.equal(geometry.graph,world.graph);
  const movement=nativeWorkerRoadMovement(world,{handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0],routeGeometry:geometry});
  assert.equal(movement.laneIntervals.length,count);
  for(const bounds of movement.laneIntervals){assert.ok(bounds.minimum[0]>0&&bounds.minimum[0]<1);assert.deepEqual(bounds.maximum,[1,1,1,1]);assert.ok(bounds.oppositeMinimum[0]>0&&bounds.oppositeMinimum[0]<1);}
  const[node,record]=geometry.nodes.entries().next().value;
  assert.equal(record.graphNode,node);assert.equal(record.paths.length,count);assert.equal(record.throughPairs.length,2);
  assert.equal(movement.nodeConnections,geometry.nodeConnections);
  assert.deepEqual(record.connectionKinds,Array(count).fill(count===2?1:3));
  for(let path=0;path<count;path++){
   assert.equal(nativeCarNodeConnectionKind(movement.nodeConnections,node,path),record.connectionKinds[path]);
   const next=(path+1)%count;assert.ok(Number.isInteger(nativeVehicleClassifyPath(geometry,node,path,next)));
   assert.ok([1,2,3].includes(nativeVehicleNodeTransitionByte(geometry,record,path,next)));
  }
 }
});
