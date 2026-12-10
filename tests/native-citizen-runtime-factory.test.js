import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeCitizenRuntime,createNativeCitizenRuntimeFactory} from '../src/native-citizen-runtime-factory.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(row=>row.key==='CapeTrinity:1027');
const assets={clock:json('assets/rules/clock.json'),maps:json('assets/rules/residential-maps.json'),unitSinkBindings:json('assets/rules/unit-sink-bindings.json')};
function cityOptions(extra={}){return{
 clock:assets.clock,nativeRegionalDefinitions:json('assets/rules/regional-population.json'),
 nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},
 nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key:site.key,snapshot:json('assets/'+site.file)},...extra,
};}
function make(extra={}){return new City(json('assets/catalog.json'),json('assets/rules/economy.json'),cityOptions(extra));}
function transportBoundary({state,core,pool,snapshot}){
 //The actual City source lifecycle and target registry run here. This test
 //boundary reports unreachable; it never fabricates a road or moving actor.
 const frames=snapshot?.frames??0,counts={frames};
 core.handlers.push(()=>assert.fail('No unreachable departure can start'));
 core.sinkHandlers.push(()=>{});
 return{
  carWorld:{core,pool,carScenes:()=>[]},
  entryIndex:id=>Object.keys(state.nativeHidden.definitions.transports).map(key=>parseInt(key,16)).indexOf(id),
  canReach:()=>false,sinkHandlerIndices:()=>[0],
  dispatch(){assert.equal(pool.queue.length,0);},advanceTick(){counts.frames++;},snapshot:()=>({...counts}),
 };
}

test('concrete original City runtime clocks create both regional Units, register48 original sinks and preserve unreachable inventory',()=>{
 const city=make(),before=city.nativeGlobals.bins.get(0x9c124fc1).amount;
 const runtime=new NativeCitizenRuntime({city,assets,createTransport:transportBoundary});
 for(let tick=0;tick<40;tick++)runtime.advanceTick();
 assert.ok([...city.nativeHidden.records.values()].every(record=>record.definition!=='unit-e5b99030'));
 assert.equal(city.nativeHidden.records.size,4);
 assert.equal(runtime.core.targetRecords.length,48);
 assert.equal(runtime.pool.transactions.size,0);
 assert.equal(city.nativeGlobals.bins.get(0x9c124fc1).amount,before);
 assert.equal(runtime.core.word17a0,40);
 assert.equal(runtime.journal.length,0);
 for(const id of ['8a509bf9','8a509bfa','8a509bfb','ed367dd8','1e3f9b9b','303be658','0a396c31'])assert.equal(runtime.unsupportedRules.has(id),false,'Actual closed control gates fail before unsupported positive actions');
});

test('City factory commits canonical native runtime on reload and advances the same core clock without refilling original globals',()=>{
 const factory=createNativeCitizenRuntimeFactory({assets,createTransport:transportBoundary});
 const city=make({nativeTrafficFactory:factory});
 for(let tick=0;tick<18;tick++)city.nativeTraffic.advanceTick();
 const saved=JSON.parse(city.serialize());
 const next=make({nativeTrafficFactory:factory});next.restore(saved);
 assert.deepEqual(next.nativeTraffic.snapshot(),saved.nativeTraffic);
 assert.deepEqual(next.nativeGlobals.snapshot(),saved.nativeGlobals);
 next.nativeTraffic.advanceTick();
 assert.equal(next.nativeTraffic.core.word17a0,19);
});

test('accounted pending native departures retain payload, original references and queue generations through a City reload',()=>{
 const controlledReachability=context=>{
  const result=transportBoundary(context);
  result.canReach=()=>true;
  //Keep actual queued source transactions pending at this explicit startup
  //boundary. This verifies durable ownership; no moving actor is claimed.
  result.dispatch=()=>{};
  return result;
 };
 const factory=createNativeCitizenRuntimeFactory({assets,createTransport:controlledReachability}),city=make({nativeTrafficFactory:factory});
 const before=city.nativeGlobals.bins.get(0x9c124fc1).amount;
 for(let tick=0;tick<12;tick++)city.nativeTraffic.advanceTick();
 const runtime=city.nativeTraffic.citizenRuntime,transactions=[...runtime.pool.transactions.values()];
 assert.ok(transactions.length>0);
 const immigrants=transactions.filter(tx=>tx.bins.get(0xa9ecede4)?.amount===1);
 assert.equal(before-city.nativeGlobals.bins.get(0x9c124fc1).amount,immigrants.length);
 assert.equal(runtime.pool.queue.filter(row=>row.kind===0).length,transactions.length);
 const saved=JSON.parse(city.serialize()),next=make({nativeTrafficFactory:factory});next.restore(saved);
 assert.deepEqual(next.nativeTraffic.snapshot(),saved.nativeTraffic);
 for(const tx of next.nativeTraffic.pool.transactions.values()){
  assert.equal(next.nativeHidden.pool.resolve({slot:tx.sourceUnit,stamp:tx.sourceStamp}),tx.sourceUnit);
  assert.deepEqual(tx.reference10,[tx.sourceUnit,tx.sourceStamp]);
 }
});

test('central-frame advancement moves the transport every frame and restores exact fractional native time on reload',()=>{
 const factory=createNativeCitizenRuntimeFactory({assets,createTransport:transportBoundary}),city=make({nativeTrafficFactory:factory});
 let ticks=0;const firstMinute=city.minute;
 for(let frame=0;frame<47;frame++)ticks+=city.advanceFrame(1/60).ticks;
 assert.equal(ticks,1);assert.equal(city.nativeTraffic.core.word17a0,1);
 assert.equal(city.minute,firstMinute+1,'The macro City clock must consume the native tick once');
 assert.equal(city.nativeTraffic.snapshot().transport.frames,47);
 const saved=JSON.parse(city.serialize()),next=make({nativeTrafficFactory:factory});next.restore(saved);
 assert.deepEqual(next.nativeTraffic.snapshot(),saved.nativeTraffic);
 for(let frame=0;frame<50;frame++){
  assert.deepEqual(next.advanceFrame(1/60),city.advanceFrame(1/60));
  assert.deepEqual(next.nativeTraffic.snapshot(),city.nativeTraffic.snapshot());
  assert.equal(next.minute,city.minute);
 }
});
