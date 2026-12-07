import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePedestrianOptionTable,nativeSelectPedestrianAppearance} from '../src/pedestrian-appearance-selection.js';
import {pedestrianIdleSpeedSquaredThreshold,nativeVehicleRuntimeSource} from '../src/vehicle-render-runtime.js';
const json=file=>JSON.parse(readFileSync(new URL(file,import.meta.url))),fixture=json('./fixtures/native-pedestrian-appearance-selection.json'),catalog=json('../assets/pedestrians/catalog.json');

test('body/head flags, packed palette and Float scale match640 whole original0077f050 executions',()=>{
 assert.equal(fixture.cases.length,640);
 for(const row of fixture.cases){const actual=nativeSelectPedestrianAppearance(row.appearance,row.frame,{idleSpeedSquaredThreshold:row.idleSpeedSquaredThreshold});assert.deepEqual({...actual,modelFlag:actual.modelFlag.toString(16).padStart(16,'0')},row.output);}
});
test('production pedestrian idle predicate comes from the pinned targeted runtime capture',()=>{
 assert.equal(pedestrianIdleSpeedSquaredThreshold,0.010000000707805157);
 assert.equal(catalog.runtime.idleSpeedSquaredThreshold,pedestrianIdleSpeedSquaredThreshold);assert.equal(catalog.runtime.idleThresholdBytes,'0bd7233c');assert.equal(catalog.runtime.sourceCodeSha256,nativeVehicleRuntimeSource.sourceCodeSha256);
 assert.equal(catalog.runtime.sourceReceiptSha256,nativeVehicleRuntimeSource.sourceReceiptSha256);
 const options=nativePedestrianOptionTable(catalog.appearances.acccd1d5.properties),frame={randomBits:0,scale:1,velocity:[0,0,0]};
 const idle=nativeSelectPedestrianAppearance(options,frame);frame.velocity=[0,1.2,0];const moving=nativeSelectPedestrianAppearance(options,frame);
 assert.equal(idle.modelFlag&0x1ffn,1n);assert.equal(moving.modelFlag&0x1ffn,2n);assert.equal(idle.modelFlag&~0x1ffn,moving.modelFlag&~0x1ffn);
 frame.velocity=[.1,0,0];assert.equal(nativeSelectPedestrianAppearance(options,frame).modelFlag&0x1ffn,1n);
 frame.velocity=[Math.fround(.10000001),0,0];assert.equal(nativeSelectPedestrianAppearance(options,frame).modelFlag&0x1ffn,2n);
});
test('all three original worker option tables select supported parts and preserve stable appearance',()=>{
 for(const transport of Object.values(catalog.transports)){
  const options=nativePedestrianOptionTable(catalog.appearances[transport.appearance].properties);
  assert.ok(options.numOptions>options.rows.length);
  for(let i=0;i<200;i++){
   const frame={velocity:[0,1.2,0],randomBits:Math.imul(i,165130937)>>>0,scale:1},a=nativeSelectPedestrianAppearance(options,frame),b=nativeSelectPedestrianAppearance(options,frame);
   assert.deepEqual(a,b);assert.equal(a.modelFlag>>29n,0n);assert.ok(Number.isFinite(a.scale));
  }
 }
 assert.throws(()=>nativeSelectPedestrianAppearance({rows:[],numOptions:1},{velocity:[0,0,0],randomBits:0,scale:1}),/option count/);
 assert.throws(()=>nativeSelectPedestrianAppearance({rows:[],numOptions:0},{velocity:[0,0,0],scale:1}),/native frame/);
});
