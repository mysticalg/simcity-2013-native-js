import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeCitizenRuntime,createNativeCitizenRuntimeFactory} from '../src/native-citizen-runtime-factory.js';
import {createNativeWorkerWorld} from '../src/native-worker-world-factory.js';
import {createNativeWorkerRoadRuntime} from '../src/native-worker-road-runtime.js';
import {nativeCityRuntimeAssetPaths} from '../src/native-city-runtime-assets.js';
import {STREET_ENTRY} from '../src/road-surfaces.js';
import {nativeRoadFamilyMask} from '../src/road-connection-mask.js';
import {nativeDetermineCarPreferredLane} from '../src/car-route-preferred-lane.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const assets=Object.fromEntries(Object.entries(nativeCityRuntimeAssetPaths).map(([name,file])=>[name,json(file)]));
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(row=>row.key==='CapeTrinity:1027');
function setup({roads=[],snapshot=null}={}){
 const city=new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{
  clock:assets.clock,nativeRegionalDefinitions:json('assets/rules/regional-population.json'),
  nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},
  nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)},
 });
 //Controlled geometry fixture only: all births, capacity, transactions and
 //route answers below must still come from the actual native City owners.
 city.terrain={height:()=>0};city.roads=roads;city.authoredRoadCurves=[];
 let transport,roadRuntime;
 const runtime=new NativeCitizenRuntime({city,assets,snapshot,createTransport:context=>{
  roadRuntime=createNativeWorkerRoadRuntime(context);transport=createNativeWorkerWorld({...context,roadRuntime});return transport;
 }});
 return{city,runtime,get transport(){return transport;},get roadRuntime(){return roadRuntime;}};
}
test('the production road aggregate joins actual empty City birth, generated Unit connectors, sink routes and frame persistence',()=>{
 const value=setup();
 assert.deepEqual(value.roadRuntime.movement.preferredExcludedKinds,nativeRoadFamilyMask(value.roadRuntime.registration.registry,0xb940136f));
 for(let i=0;i<40;i++)value.runtime.advanceTick();
 assert.equal(value.transport.carWorld.actors.size,0);
 assert.equal(value.city.nativeHidden.records.size,4);
 assert.ok(value.roadRuntime.sinkContexts.size>0);
 for(const context of value.roadRuntime.contexts)assert.equal(context.totalCount,0);
 for(const [slot]of value.transport.sourceOwners.hiddenSinks.views){
  const scene=value.transport.sourceOwners.prepareUnitScene(value.transport.sourceOwners.unitForIndex(slot),0x03106c2e);
  assert.ok(scene.graph.paths.length>0);
 }
 const snapshot=value.transport.snapshot();assert.doesNotThrow(()=>JSON.stringify(snapshot));
 assert.equal(snapshot.road.registration.scheme,'unsigned-resource-identity-v1');
 assert.deepEqual(snapshot.road.primary,[]);
});

test('production lane-selection masks support original turn3 before and after road graph replacement',()=>{
 const value=setup({roads:[{id:1,sourceEntry:STREET_ENTRY,a:{x:-1000,y:0},b:{x:0,y:0}},{id:2,sourceEntry:STREET_ENTRY,a:{x:0,y:0},b:{x:0,y:1000}}]});
 value.city.trafficRules=assets.traffic;value.city.roadTypes=json('assets/roads/catalog.json');
 const check=()=>{
  const state=value.roadRuntime.movement;
  assert.equal(state.preferredExcludedKinds.length,8);
  assert.deepEqual(state.preferredExcludedKinds,nativeRoadFamilyMask(value.roadRuntime.registration.registry,0xb940136f));
  const actor={reservations:[],controlByte:0,laneBytes:[0,0,0],field1d3:255,rows:Array.from({length:12},(_,i)=>[i===0?0:i===1?2:-1,3,i===1?3:0])};
  assert.doesNotThrow(()=>nativeDetermineCarPreferredLane(state,actor,{pathLanePreferenceFlag:()=>false}));
 };
 check();assert.equal(value.city.changeRoad(1,'upgrade').ok,true);value.roadRuntime.advanceTick(value.transport.carWorld,0);check();
});
test('full City reload retains the actual graph, directional heap aliases and target registry, then advances the same original frame',()=>{
 const factory=createNativeCitizenRuntimeFactory({assets,createTransport:context=>createNativeWorkerWorld({...context,roadRuntime:createNativeWorkerRoadRuntime(context)})});
 const terrain={height:()=>0,dryFootprint:()=>true},authoredRoadCurves=[];
 const make=()=>new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{
  clock:assets.clock,nativeRegionalDefinitions:json('assets/rules/regional-population.json'),
  nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},
  nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)},
  roads:[{id:1,sourceEntry:0x0984f4ed,a:{x:-1000,y:-1000},b:{x:1000,y:-1000}}],roadTypes:json('assets/roads/catalog.json'),trafficRules:assets.traffic,terrain,authoredRoadCurves,nativeTrafficFactory:factory,
 });
 const first=make();for(let i=0;i<24;i++)first.nativeTraffic.advanceTick();
 const built=first.road({x:-1000,y:0},{x:1000,y:0},STREET_ENTRY);assert.equal(built.ok,true,built.message);
 first.nativeTraffic.advanceTick();
 const saved=JSON.parse(first.serialize()),next=make();next.restore(saved,{terrain,authoredRoadCurves});
 assert.deepEqual(next.nativeTraffic.snapshot(),saved.nativeTraffic);
 for(let i=0;i<8;i++){first.nativeTraffic.advanceTick();next.nativeTraffic.advanceTick();}
 assert.deepEqual(next.nativeTraffic.snapshot(),first.nativeTraffic.snapshot());
});
test('a real City road receives only source-registered target projections, with no manufactured traffic',()=>{
 const value=setup({roads:[{id:1,sourceEntry:0x0984f4ed,a:{x:-1000,y:-1000},b:{x:1000,y:-1000}}]});
 for(let i=0;i<400;i++)value.runtime.advanceTick();
 assert.equal(value.roadRuntime.roadWorld.graph.paths.length,1);
 assert.ok(value.roadRuntime.contexts.some(context=>context.totalCount>0));
 assert.ok(value.transport.sourceOwners.carSinks.targetPoints.size>0);
 assert.doesNotThrow(()=>value.transport.snapshot());
 value.city.roads=[...value.city.roads,{id:2,sourceEntry:0x0984f4ed,a:{x:-1000,y:0},b:{x:1000,y:0}}];
 const core=value.runtime.core,pool=value.runtime.pool,random=structuredClone(value.runtime.randomStates),targets=structuredClone(core.targetRecords);
 assert.doesNotThrow(()=>value.roadRuntime.advanceTick(value.transport.carWorld,0));
 assert.equal(value.roadRuntime.roadWorld.graph.paths.length,2);
 assert.equal(value.runtime.core,core);assert.equal(value.runtime.pool,pool);
 assert.deepEqual(core.targetRecords,targets);assert.deepEqual(value.runtime.randomStates,random);
 assert.equal(value.transport.carWorld.roadWorld,value.roadRuntime.roadWorld);
 assert.equal(value.transport.snapshot().road.roadSignature,JSON.stringify(value.city.roads));
});
