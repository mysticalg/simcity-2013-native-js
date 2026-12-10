import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGrowCarRoutingStorage,NativeWorkerRoadRouting} from '../src/native-worker-road-routing.js';
import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph,nativeWorkerRoadMovement} from '../src/native-worker-roads.js';
import {nativeRouteCostProcess} from '../src/route-cost-update.js';
import {nativeRegisterRouteTarget} from '../src/route-target-registration.js';
import {nativeVehicleRouteQuery} from '../src/vehicle-route-query.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));

test('96 whole original routing vector growth executions preserve retained weights and congestion records',()=>{
 const fixture=json('tests/fixtures/native-car-routing-storage.json');assert.equal(fixture.cases.length,96);
 for(const {input,expected} of fixture.cases){
  const storage={pathWeights:[structuredClone(input.weights),structuredClone(input.weights)],congestion:[structuredClone(input.congestion),structuredClone(input.congestion)]};
  const first=storage.congestion[0][0];
  nativeGrowCarRoutingStorage(storage,input.count);
  for(const side of [0,1])assert.deepEqual({weights:storage.pathWeights[side],congestion:storage.congestion[side]},expected);
  if(first)assert.equal(storage.congestion[0][0],first);
 }
});

test('real city queue preparation and native route contexts share source-produced weight arrays',()=>{
 const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
 const world=nativeWorkerRoadGraph([{id:1,sourceEntry:0x0984f4ed,a:{x:0,y:0},b:{x:500,y:0}}],registration,json('assets/roads/traffic-runtime.json'),()=>0);
 const movement=nativeWorkerRoadMovement(world,{handlerIdentity:0x54abdf8c,leftHandTraffic:false,stoppedTimeLimit:10,orientationReference:[0,0,1],verticalFallback:[1,0,0],routeGeometry:{graph:world.graph,nodes:new Map()}});
 const configuration={definitions:registration.definitions,excludedKinds:Array(8).fill(0),fallbackBudget:700,contextCursor:0};
 const owner=new NativeWorkerRoadRouting(movement,configuration,{getConfiguration:()=>null,getProperty:()=>{throw Error('No configuration property query is allowed after null');},nextContext:()=>1});
 const mask=world.maskForTransport({pathFilterKnown:true,pathFilter:null,handler:0x54abdf8c});
 const context=owner.createRouteContext({allowedKinds:mask,modeByte:1,directionInput:0},null);
 assert.equal(context.graph,world.graph);assert.equal(context.pathWeights[0],movement.pathWeights[0]);assert.equal(context.pathWeights[1],movement.pathWeights[1]);
 assert.equal(owner.prepare(),700);assert.deepEqual(movement.pathWeights,[[0],[0]]);
 nativeRegisterRouteTarget(context,0,0,.5,101,3,{hasNodeRecord:()=>false});nativeRouteCostProcess(context,1000,{hasNodeRecord:()=>false});
 assert.deepEqual(context.directional[0][0],{count:3,records:[{parameter:.5,key:101}]});
 assert.equal(nativeVehicleRouteQuery(context,0,0).length,1);
 for(let id=0;id<60;id++)world.primary[0].queues[0].push([0,0,0,0,id]);
 owner.prepare();assert.deepEqual(movement.pathWeights,[[1500],[0]]);assert.deepEqual(context.pathWeights,[[1500],[0]]);
 assert.deepEqual(owner.storage.congestion[0][0],{ratio:1,contextIndex:1,dirty:1});
 world.primary[0].queues[0].length=0;owner.prepare();assert.deepEqual(context.pathWeights,[[0],[0]]);
});

test('existing route weight storage cannot be silently replaced by a second owner',()=>{
 const movement={roadGraph:{},primary:[],pathProfiles:[],roadStyles:[],pathWeights:[[],[]]};
 const configuration={definitions:{},excludedKinds:Array(8).fill(0),fallbackBudget:0,contextCursor:0};
 assert.throws(()=>new NativeWorkerRoadRouting(movement,configuration,{getConfiguration:()=>null,getProperty:()=>null,nextContext:()=>0}),/weight owner differs/);
});
