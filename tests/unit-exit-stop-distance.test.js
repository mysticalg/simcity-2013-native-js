import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarUnitExitStopDistance} from '../src/unit-exit-stop-distance.js';
import {nativeGraphNextAuthoredPath} from '../src/graph-path-ring.js';
import {nativeUnitPathProperties,nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),fixture=json('./fixtures/native-unit-exit-stop-distance.json'),MAX=Math.fround(3.4028234663852886e38);

test('unit exit distance matches 384 complete original lookaheads with full lane cursors and metadata continuation unhooked',()=>{
 assert.equal(fixture.routine,'0071e050');assert.equal(fixture.cases.length,384);
 for(const [index,row]of fixture.cases.entries()){
  const input=row.input,before=structuredClone(input);
  assert.equal(nativeCarUnitExitStopDistance({distance2a4:input.distance2a4},{flags:input.flags,field16c:input.front,field164:input.lookahead},{previousParameter:input.parameter},{graph:input.graph,pathSamples:input.pathSamples},input.path,input.direction),row.expected,`original exit lookahead ${index}`);
  assert.deepEqual(input,before);
 }
});

test('authored path continuation matches 28 original cases and rejects branches or different metadata despite matching connectivity',()=>{
 assert.equal(fixture.nextPathRoutine,'0060b2c0');assert.equal(fixture.nextCases.length,28);
 for(const row of fixture.nextCases)assert.equal(nativeGraphNextAuthoredPath(row.graph,row.path,row.direction),row.expected);
});

test('real bundled home driveway reports a finite exit stop only when the native lookahead reaches its end',()=>{
 const source=json('../assets/traffic/unit-paths.json'),asset=source.assets['2c59d37e-e5bc6ecd'],registry=new Map(Object.keys(source.pathDefinitions).map((key,index)=>[parseInt(key,16),index])),scene=nativeBuildUnitPathGraph(nativeUnitPathProperties(source,asset.visualResource),0xf44f784a,key=>registry.get(key)??-1);
 const binding=scene.graph.pathBindings.find(binding=>binding.connectionType===registry.get(0x03106c2e)),path=binding.exitPath,actor={flags:0,field16c:Math.fround(4.135371208190918),field164:3};
 assert.equal(nativeCarUnitExitStopDistance({distance2a4:3},actor,{previousParameter:1},scene,path,1),MAX);
 actor.field164=1000;const distance=nativeCarUnitExitStopDistance({distance2a4:3},actor,{previousParameter:1},scene,path,1);
 assert.equal(distance,Math.fround(scene.pathSamples[path][9]-actor.field16c));
 // This actual authored driveway is shorter than the car's front extent.
 // Its native stop distance is negative and must not be clamped or hidden.
 assert.ok(distance<0);
 actor.flags=4;assert.equal(nativeCarUnitExitStopDistance({distance2a4:3},actor,null,null,-1,1),MAX,'native flag guard consumes no scene or path');
});
