import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNativeSpeedSelection} from '../src/native-speed-panel.js';
const load=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const fixture=load('./fixtures/native-speed-ui.json');
test('pause/resume and cycling match 57 original controller state transitions, including external speed events',()=>{
 let count=0;
 for(const row of fixture.cases){
  const state=createNativeSpeedSelection();state.sync(row.initial,'city');
  for(const step of row.steps){
   if(!step.action.startsWith('external:'))assert.equal(step.action==='pause'?state.pauseValue():state.cycleValue(),step.speed);
   assert.deepEqual(state.sync(step.speed,'city'),{paused:step.paused,displaySpeed:step.displaySpeed});count++;
  }
 }
 assert.equal(count,57);
});
test('city switching keeps the previous running speed with its own city and does not change it until synchronization',()=>{
 const state=createNativeSpeedSelection();state.sync(10,'A');assert.equal(state.pauseValue(),0);
 state.sync(0,'A');assert.equal(state.pauseValue(),10);
 assert.equal(state.cycleValue(),1);assert.equal(state.pauseValue(),10,'requesting a change does not mutate acknowledged state');
 state.sync(3,'B');state.sync(0,'B');assert.equal(state.pauseValue(),3);
 state.sync(0,'A');assert.equal(state.pauseValue(),10);
 assert.throws(()=>state.sync(9,'A'),/Known city speed/);
});
test('native panel image states and controller source retain their recovery hashes and original geometry',()=>{
 const source=load('../assets/ui/native-hud/source.json'),catalog=load('../assets/ui/native-hud/catalog.json');
 assert.equal(fixture.sourceSha256,source.sources[source.controller].sha256);assert.equal(fixture.controllerFragmentSha256,source.controllerFragmentSha256);
 assert.equal(catalog.pause.id,158154341);assert.equal(catalog.pause.left,28);assert.equal(catalog.pause.width,40);
 assert.deepEqual(catalog.speeds.map(row=>row.id),[158154345,158154349,158154352]);
 for(const row of catalog.speeds){assert.equal(row.left,142);assert.equal(row.width,40);assert.equal(row.height,39);assert.equal(row.images.length,8);}
 for(const row of source.images){const bytes=readFileSync(new URL('../assets/'+row.file,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);assert.equal(bytes.subarray(1,4).toString(),'PNG');}
});
