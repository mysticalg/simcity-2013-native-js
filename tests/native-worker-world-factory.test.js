import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeCitizenRuntime} from '../src/native-citizen-runtime-factory.js';
import {createNativeWorkerWorld} from '../src/native-worker-world-factory.js';
import {nativeWorkerRoadRegistry,nativeWorkerRoadGraph} from '../src/native-worker-roads.js';
import {NativeWorkerRoadRouting} from '../src/native-worker-road-routing.js';
import {nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(row=>row.key==='CapeTrinity:1027');
const assets={clock:json('assets/rules/clock.json'),maps:json('assets/rules/residential-maps.json'),unitSinkBindings:json('assets/rules/unit-sink-bindings.json'),
 carShapeProperties:json('assets/rules/car-shape-properties.json'),carAdmissionProperties:json('assets/traffic/car-admission-properties.json'),
 workerWorldProperties:json('assets/traffic/worker-world-properties.json'),citizenUnitProperties:json('assets/traffic/citizen-unit-properties.json')};
function setup(){
 const city=new City(json('assets/catalog.json'),json('assets/rules/economy.json'),{
  clock:assets.clock,nativeRegionalDefinitions:json('assets/rules/regional-population.json'),
  nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},
  nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)},
 });
 let transport;
 const runtime=new NativeCitizenRuntime({city,assets,createTransport:context=>{
  // The real preparation/Unit/sink owner under test sees an actual empty road
  // graph. Graphics and frame aggregates are explicit fixture boundaries;
  // they cannot grant reachability or manufacture a journey.
  const registration=nativeWorkerRoadRegistry(json('assets/rules/road-definition-properties.json'),json('assets/traffic/worker-road-properties.json'));
  const world=nativeWorkerRoadGraph([],registration,json('assets/roads/traffic-runtime.json'),()=>assert.fail('No empty graph terrain queries'));
  const movement={roadGraph:world.graph,primary:world.primary,pathProfiles:world.profiles,roadStyles:world.styles};
  const routing=new NativeWorkerRoadRouting(movement,{definitions:registration.definitions,excludedKinds:Array(8).fill(0),fallbackBudget:0,contextCursor:0},
   {getConfiguration:()=>null,getProperty:()=>assert.fail('No absent configuration reads'),nextContext:()=>0});
  const contexts=new Map(),graphicsUnits=new Map();
  const roadRuntime={registration,roadWorld:world,routing,unitPathState:{sourceStates:new Map(),defaultConnectionType:-1},admissionState:{activeCount:0,limit2ac:0,limit2b0:0},
   // Generated entrance ownership is outside this empty-road fixture. The
   // factory cannot replace6D23A0's genuine generated connector with this
   // authored-only controlled boundary in production.
   prepareUnitScene:(unit,properties,filter)=>nativeBuildUnitPathGraph(properties,filter,key=>registration.byIdentity.get(key)??-1),
   targetProjectionProviders:{refreshPath:()=>assert.fail('An empty graph has no target projection')},
   contextForSink(sink,create){
    if(!contexts.has(sink)&&create){
     const value=routing.createRouteContext({allowedKinds:Array(8).fill(0),modeByte:0,directionInput:0},null);
     Object.defineProperty(value,'capacity30',{get:()=>value.totalCount});contexts.set(sink,value);
    }
    return contexts.get(sink)??null;
   },
   attachSource:()=>assert.fail('A zero-capacity genuine context rejects before source projection'),
   notifyRouteChange:()=>assert.fail('No actor reservations in empty road graph'),
   bindWorld(value,source){this.world=value;this.source=source;},
   advanceTick(value){assert.equal(value,this.world);routing.prepare();value.admitPending();assert.equal(value.actors.size,0);},
   finishFrame(){assert.equal(world.graph.paths.length,0);},
   snapshot:()=>({contexts:[...contexts.keys()]}),restore:()=>assert.fail('Not a restore fixture'),
  };
  const graphics={sceneCore:{},unitForIndex:slot=>graphicsUnits.get(slot)??null,
   consumeSpawnPose:()=>assert.fail('No created car can consume a graphics spawn'),notifySink:()=>assert.fail('No created car sink notification')};
  transport=createNativeWorkerWorld({...context,roadRuntime,graphics});return transport;
 }});
 return {city,runtime,get transport(){return transport;}};
}
test('the concrete worker factory joins real City Unit lifetimes, ordered shape registry and original sink callbacks',()=>{
 const {city,runtime,transport}=setup();
 assert.equal(transport.carWorld.core,runtime.core);assert.equal(transport.carWorld.pool,runtime.pool);
 assert.equal(transport.carWorld.entryKeys.length,196);
 assert.equal(runtime.core.handlers.length,1);assert.equal(runtime.core.completionHandlers.length,1);assert.equal(runtime.core.sinkHandlers.length,1);
 for(let tick=0;tick<40;tick++)runtime.advanceTick();
 assert.equal(city.nativeHidden.records.size,4);assert.equal(runtime.core.targetRecords.length,48);
 assert.equal(runtime.pool.transactions.size,0);assert.equal(transport.carWorld.actors.size,0);
 const owner=transport.sourceOwners;
 for(const [slot,record]of city.nativeHidden.records){
  const unit=owner.unitForIndex(slot),reference=owner.unitReference(slot);
  assert.equal(unit,runtime.core.units[slot]);assert.equal(unit,runtime.hiddenSinks.views.get(slot).unit);
  assert.equal(owner.owners.unitForReference(reference),unit);
  assert.equal(unit.instance2ac,record.root.runtime.propertySelector);
  const scene=owner.prepareUnitScene(unit,0x03106c2e);
  assert.equal(scene.graph.paths.length,0);assert.deepEqual(scene.graph.pathBindings,[]);
  assert.equal(owner.resolveUnitScene(reference,unit.definitionId,unit.instance2ac),scene);
  assert.equal(owner.resolveUnitScene([reference[0],(reference[1]+1)>>>0],unit.definitionId,unit.instance2ac),null);
 }
 assert.ok([...owner.carSinks.targetPoints.values()].every(rows=>rows.length>0&&rows.every(point=>point.path===-1&&point.amount===0)));
});
test('worker metadata preserves origin/current transaction references, unknown property coverage and missing visual containers',()=>{
 const {city,runtime,transport}=setup(),owner=transport.sourceOwners;
 const [first,second]=[...city.nativeHidden.records.keys()];
 const origin=owner.unitReference(first),current=owner.unitReference(second);
 runtime.pool.transactions.set(99,{sourceUnit:origin[0],sourceStamp:origin[1],reference10:current});
 assert.equal(owner.transactionUnitIndex(99,8),first);assert.equal(owner.transactionUnitIndex(99,16),second);
 assert.equal(owner.owners.transactionUnit(99,16),owner.unitForIndex(second));
 runtime.pool.transactions.get(99).reference10=[current[0],current[1]+1];assert.equal(owner.transactionUnitIndex(99,16),-1);
 assert.throws(()=>owner.unitForIndex(first).properties.get(0x12345678),/not been recovered/);
 const absent=Object.entries(assets.workerWorldProperties.sinks).find(([,value])=>value.visual===null)[0];
 const sink=owner.sinkForIndex(runtime.registry.sinkIndex(parseInt(absent,16)));
 assert.equal(sink.identity,parseInt(absent,16));assert.throws(()=>sink.properties,/fallback has not been recovered/);
 assert.equal(transport.entryIndex(0x66b91bdf)>=0,true);assert.equal(transport.entryIndex(0x8e375d1c),-1);
});
