import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {OriginalCarRenderer,nativeCarRenderPredicate,nativeCarAppearanceAssetPaths} from '../src/vehicle-renderer.js';
import {nativeSceneVisualRandomWord} from '../src/scene-visual-random.js';
function sourceScene(){
 const common={sinkIndex:2,entryIndex:3,position:[0,0,0],direction:[0,1,0]},actor={flags:1,controlByte:8},visual={field0:nativeSceneVisualRandomWord({word:12345})};
 return {owner:{},entryIndex:3,visibleIds:[7],commonCount:8,getCommon:id=>{assert.equal(id,7);return common;},getVisual:id=>{assert.equal(id,7);return visual;},getActor:id=>{assert.equal(id,7);return actor;},core:{isReady:()=>true,getValue:id=>{assert.equal(id,0xfee618);return 0;}},common,actor,visual};
}
async function load(appearanceKey=null){
 const requested=[],textures=[],assets=[];
 const renderer=await OriginalCarRenderer.load({appearanceKey,assetUrl:path=>{requested.push(path);return path;},fetchImpl:async path=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../'+path.slice(2),import.meta.url))),text:async()=>readFileSync(new URL('../'+path.slice(2),import.meta.url),'utf8')}),textureLoader:{loadAsync:async path=>{const texture=new THREE.Texture();texture.userData.path=path;texture.addEventListener('dispose',()=>assets.push(path));textures.push(texture);return texture;}}});
 return {renderer,requested,textures,assets};
}
test('production car loader loads all4 original models and6 textures through the supplied cache URL resolver',async()=>{
 const {renderer,requested,textures,assets}=await load();try{
  assert.equal(renderer.batches.batches.length,4);assert.equal(textures.length,6);assert.equal(new Set(requested.filter(path=>path.endsWith('.png'))).size,6);assert.equal(requested.filter(path=>path.includes('/models/')).length,4);
  const source=sourceScene();renderer.update(source,new THREE.Vector3(0,-30,20));assert.equal(renderer.stats.rendered,1);assert.equal(renderer.outputs[0].paintByte,source.visual.field0&255);assert.deepEqual(renderer.outputs[0].frame.position,[0,0,0]);
  source.common.position[0]=12;source.common.direction=[1,0,0];assert.equal(renderer.update(source,[0,-30,20]),true);assert.deepEqual(renderer.outputs[0].matrix.slice(12,15),[12,0,0]);assert.deepEqual(renderer.stats.modelCounts,[1,0,0,0]);
  renderer.update(source,[1200,-30,20]);assert.deepEqual(renderer.stats.modelCounts,[0,0,0,1]);source.visibleIds=[];renderer.update(source,[0,-30,20]);assert.equal(renderer.stats.rendered,0);assert.equal(renderer.visualLatches.size,0);assert.equal(assets.length,0,'retirement retains shared assets');
 }finally{renderer.dispose();}assert.equal(assets.length,6);
});
test('render latch survives frames but never mutates saved actor bytes, retires on replacement and clear retains assets',async()=>{
 const {renderer,assets}=await load(),source=sourceScene(),before=JSON.stringify(source.actor);
 try{
  renderer.update(source,[0,-30,20]);assert.equal(renderer.outputs[0].vehiclePredicate,false);
  renderer.update(source,[0,-30,20]);assert.equal(renderer.outputs[0].vehiclePredicate,true);
  for(let i=0;i<60;i++)renderer.update(source,[0,-30,20]);assert.equal(JSON.stringify(source.actor),before,'RAF cadence leaves canonical actor snapshot unchanged');
  source.getActor=()=>({...source.actor});renderer.update(source,[0,-30,20]);assert.equal(renderer.outputs[0].vehiclePredicate,false,'a genuinely replaced actor starts from its own native control bit');
  renderer.clear();assert.equal(renderer.stats.rendered,0);assert.equal(renderer.visualLatches.size,0);assert.equal(renderer.height.baseHeightReady,false);assert.equal(assets.length,0);assert.equal(JSON.stringify(source.actor),before);
 }finally{renderer.dispose();}
});
test('native scene predicate matches1024 whole original7290a0 executions without changing motion flags',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-scene-matrix.json',import.meta.url)));assert.equal(fixture.predicateCases.length,1024);
 for(const row of fixture.predicateCases){const actor={flags:row.flags,controlByte:row.controlByte};assert.equal(nativeCarRenderPredicate(actor),row.result);assert.equal(actor.controlByte,row.nextControlByte);assert.equal(actor.flags,row.flags);}
});

test('immigration keeps transport and carried-resource appearances separate, uses their own transforms and native LOD inputs',async()=>{
 const index=JSON.parse(readFileSync(new URL('../assets/traffic/immigration/catalog.json',import.meta.url)));
 assert.equal(index.entries.length,9);for(const key of index.entries)assert.deepEqual(nativeCarAppearanceAssetPaths(key),{assetBase:'./assets/traffic/immigration/',catalogFile:'transport-catalog.json'});
 assert.throws(()=>nativeCarAppearanceAssetPaths('40e0c100:deadbeef'),/not admitted/);
 const transport=await load('00b1b104:40e1c600:31ed442d'),resource=await load(index.resource);
 try{
  assert.equal(transport.renderer.baseAppearance.scale,Math.fround(1.2));assert.equal(resource.renderer.baseAppearance.scale,1);
  assert.equal(transport.renderer.catalog.selection.thresholds.length,3);assert.deepEqual(resource.renderer.catalog.selection.thresholds,[]);assert.equal(resource.renderer.catalog.selection.maximumDistance,5117.626953125);
  assert.notEqual(transport.renderer.catalog.models[0].sourceSha256,resource.renderer.catalog.models[0].sourceSha256);
  const scene=sourceScene();transport.renderer.update(scene,[1200,0,20]);resource.renderer.update(scene,[1200,0,20]);assert.deepEqual(transport.renderer.stats.modelCounts,[0,0,0,1]);assert.deepEqual(resource.renderer.stats.modelCounts,[1,0,0,0],'no-threshold source branch actually retains native model0');
  scene.common.position=[9,4,2];resource.renderer.update(scene,[0,0,20]);assert.deepEqual(resource.renderer.outputs[0].matrix.slice(12,15),[9,4,2]);assert.equal(resource.renderer.stats.rendered,1);
  assert.equal(transport.requested.some(path=>path==='./assets/traffic/catalog.json'),false);assert.equal(resource.requested.some(path=>path==='./assets/traffic/catalog.json'),false);
 }finally{transport.renderer.dispose();resource.renderer.dispose();}
});

test('all three original construction Vehicle entries load their recovered model and texture tables',async()=>{
 for(const key of ['87aa975c','87aa975d','87aa975e']){
  const appearance='40e0c600:'+key;
  assert.deepEqual(nativeCarAppearanceAssetPaths(appearance),{assetBase:`./assets/traffic/construction/${key}/`,catalogFile:'transport-catalog.json'});
  const {renderer,requested}=await load(appearance);
  try{
   assert.equal(renderer.catalog.visual,'00b1b104:40e1c600:'+key);
   assert.equal(renderer.catalog.models.length,4);
   assert.ok(requested.filter(path=>path.endsWith('.png')).length>0);
   renderer.update(sourceScene(),[0,-30,20]);assert.equal(renderer.stats.rendered,1);
   assert.ok(requested.filter(path=>path.includes('/models/')).every(path=>path.startsWith(`./assets/traffic/construction/${key}/`)));
  }finally{renderer.dispose();}
 }
});

test('home-intake return cars use their verified original appearance family and bundled textures',async()=>{
 const index=JSON.parse(readFileSync(new URL('../assets/traffic/residential-return/catalog.json',import.meta.url)));
 assert.deepEqual(index.entries,['40e0c600:3271b8c8','40e0c600:3271b8c9','40e0c600:3271b8ca']);
 for(const identity of index.entries)assert.deepEqual(nativeCarAppearanceAssetPaths(identity),{assetBase:'./assets/traffic/residential-return/',catalogFile:'transport-catalog.json'});
 const {renderer,requested}=await load(index.entries[0]);
 try{
  assert.equal(renderer.catalog.visual,'00b1b104:40e1c600:3271b8c8');assert.ok(requested.some(path=>path.endsWith('.png')));
  renderer.update(sourceScene(),[0,-30,20]);assert.equal(renderer.stats.rendered,1);
  assert.ok(requested.filter(path=>path.includes('/models/')).every(path=>path.startsWith('./assets/traffic/residential-return/')));
 }finally{renderer.dispose();}
});
