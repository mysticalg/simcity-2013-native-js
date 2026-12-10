import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeHiddenUnitPhase,nativeUnitNormalizedPosition} from '../src/native-hidden-unit-phase.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeUnitPool} from '../src/native-unit-pool.js';
import {nativeCarAdmissionProperties} from '../src/car-admission-properties.js';
import {nativeBuildUnitPathGraph,nativeUnitPathProperties} from '../src/unit-path-loader.js';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const fixture=json('tests/fixtures/native-hidden-unit-phase.json');
const definitions=json('assets/rules/regional-population.json'),clock=json('assets/rules/clock.json');
function core(tick=0,last=0){const events=[];return{events,word17a0:tick,word1904:last,word1908:-1,busy:0,stream:{write(bytes){events.push(Buffer.from(bytes).toString('hex'));return true;}}};}
function single(record){const pool=new NativeUnitPool();pool.allocate();const hidden={pool,definitions,records:new Map([[0,record]]),get:ref=>ref?.slot===0&&ref.stamp===0?record:null};return hidden;}
function record(){return{definition:'unit-e5b99030',bytes:{'64':1,'65':0,'66':0,'67':1},root:{unitId:'e5b99030',localFlags:0n,children:[],connected:[],runtime:{reference:{slot:0,stamp:0},propertySelector:0}}};}

test('all twenty shipped normalized positions match original0061D59A arithmetic without clamping',()=>{
 assert.equal(fixture.normalized.length,20);
 for(const row of fixture.normalized)assert.deepEqual(nativeUnitNormalizedPosition(row.position,row.playArea),row.expected);
 assert.ok(fixture.normalized.some(row=>row.expected.some(value=>value<0||value>1)));
});

test('twenty complete original005D07A0 creation journals retain exact flags, matrix order, position and clock bytes',()=>{
 for(const row of fixture.journals){
  const current=record();Object.assign(current,{transform:row.frame,graphicsGroup:row.graphicsGroup});current.root.unitId=row.unit.toString(16).padStart(8,'0');current.root.runtime.propertySelector=row.selector;
  const owner=core(row.tick,row.last),phase=new NativeHiddenUnitPhase({hidden:single(current),core:owner});
  phase.journalCreated(current,0);
  assert.deepEqual(owner.events,row.expected);
  assert.equal(owner.word1904,row.word1904);
 }
});

test('thirty complete original0061EF90 count paths match sign reset, threshold and signed overflow',()=>{
 for(const row of fixture.counts){
  const current=record();current.ruleInstances=['11111111'];current.countCache=[[row.count,-1,-1]];
  const owner=core(),phase=new NativeHiddenUnitPhase({hidden:single(current),core:owner});
  const raw=new Array(36).fill(0);raw[18]=row.threshold>>>0;
  phase.beforeSuccessAction(current,{id:'11111111',raw},1);
  assert.equal(current.countCache[0][0],row.expected);
 }
});

test('35 whole original0061F3D0 failure counters retain signed negation, thresholds and overflow',()=>{
 const failures=json('tests/fixtures/native-rule-failure-cache.json');assert.equal(failures.cases.length,35);
 for(const row of failures.cases){
  const current=record();current.ruleInstances=['11111111'];current.countCache=[[row.count,-1,-1]];
  const phase=new NativeHiddenUnitPhase({hidden:single(current),core:core()}),raw=Array(36).fill(0);raw[22]=row.threshold>>>0;
  phase.beforeFailureAction(current,{id:'11111111',raw});assert.equal(current.countCache[0][0],row.expected);
 }
});

test('nine whole005DDCD0 deletion prepasses match complete journal and LIFO free order',()=>{
 for(const row of fixture.deletions){
  const pool=new NativeUnitPool();for(let i=0;i<row.slots.length;i++)pool.allocate();
  const hidden={pool,definitions,records:new Map()},owner=core(160),phase=new NativeHiddenUnitPhase({hidden,core:owner});
  phase.retired=row.slots.map(slot=>({slot,stamp:0}));
  phase.prepareUnits();
  assert.deepEqual(owner.events,row.expected.filter(value=>typeof value==='string'));
  assert.deepEqual(pool.free,row.free);
  assert.equal(owner.word1904,row.word1904);
  assert.equal(phase.retired.length,0);
 }
});

test('actual successor caches append without creating periodic clocks and survive JSON restore',()=>{
 const pool=new NativeUnitPool(),hidden=new NativeHiddenUnits(definitions,pool,'CapeTrinity:1027',clock).initializeBootstrap();
 const current=[...hidden.records.values()][0],phase=new NativeHiddenUnitPhase({hidden,core:core()}),before=current.clocks.length;
 assert.equal(phase.beforeSuccessAction(current,definitions.rules['15a83166'],1),true);
 assert.deepEqual(current.ruleInstances,['15a83166','ba84f7fc']);
 assert.deepEqual(current.countCache,[[0,1,-1],[0,-1,-1]]);
 assert.equal(current.clocks.length,before);
 const snapshot=JSON.parse(JSON.stringify(hidden.snapshot())),restored=new NativeHiddenUnits(definitions,new NativeUnitPool(pool.snapshot()),hidden.site.key,clock).restore(snapshot);
 assert.deepEqual(restored.snapshot(),snapshot);
});

test('real marker invalidation persists its deferred free across reload without freeing the live slot early',()=>{
 const pool=new NativeUnitPool(),hidden=new NativeHiddenUnits(definitions,pool,'CapeTrinity:1027',clock).initializeBootstrap(),owner=core();
 const current=[...hidden.records.values()][0],ref={...current.root.runtime.reference},phase=new NativeHiddenUnitPhase({hidden,core:owner});
 assert.equal(phase.requestDeletion(current,ref),true);
 assert.equal(hidden.get(ref),null);assert.equal(pool.allocated(ref.slot),true);assert.ok(!pool.free.includes(ref.slot));
 const saved=JSON.parse(JSON.stringify(phase.snapshot())),hiddenSaved=JSON.parse(JSON.stringify(hidden.snapshot())),nextPool=new NativeUnitPool(pool.snapshot());
 const nextHidden=new NativeHiddenUnits(definitions,nextPool,hidden.site.key,clock).restore(hiddenSaved),next=new NativeHiddenUnitPhase({hidden:nextHidden,core:core(),snapshot:saved});
 next.prepareUnits();assert.equal(nextPool.free.at(-1),ref.slot);assert.equal(nextPool.allocate(),ref.slot);
});

test('selected visual source properties retain original public-road flags and genuine absence of private authored paths',()=>{
 const properties=json('assets/traffic/citizen-unit-properties.json');
 const expectedAssets={...json('assets/rules/resource-init.json').assets,...definitions.assets};
 assert.deepEqual(Object.keys(properties.assets).sort(),Object.keys(expectedAssets).sort());
 assert.ok(properties.missing.every(row=>row.connection==='62e6c252'&&(row.unit?['a39164d9-f2c144d4','00ae26e4-f2c144d4'].includes(row.unit):['40a0a10b:a39164d9','41e1c000:8f423ba6'].includes(row.graphics))));
 for(const name of Object.keys(definitions.assets)){
  const asset=properties.assets[name];
  const visual=nativeCarAdmissionProperties(properties,'units',name,'visualResource');
  assert.deepEqual(visual.get(0x0c907ce5),{type:1,flags:32768,value:1});
  assert.deepEqual(visual.get(0x0d63733e),{type:1,flags:32768,value:1});
  const graph=nativeBuildUnitPathGraph(nativeUnitPathProperties(properties,asset.visualResource),0,()=>{assert.fail('No authored connection exists');});
  assert.equal(graph.status,2);assert.equal(graph.graph.paths.length,0);
 }
});
