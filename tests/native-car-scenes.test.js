import test from 'node:test';
import assert from 'node:assert/strict';
import {NativeWorkerWorld} from '../src/native-worker-world.js';

test('registered moving-in and worker scene entries retain their distinct original appearances and actor ownership',()=>{
 const world=Object.create(NativeWorkerWorld.prototype);
 Object.assign(world,{
  entryKeys:['40e0c600:66b91bdf','40e0c600:31ed442d','40e0c600:23f3e9e6'],
  visualRows:new Map([[2,{field0:100}],[9,{field0:200}],[10,{field0:300}],[11,{field0:400}]]),
  visualEntries:new Map([[2,0],[9,1],[10,2],[11,1]]),
  actors:new Map([[2,{}],[9,{}],[10,{}]]),
  handler:{records:new Map([[2,{entryIndex:0}],[9,{entryIndex:1}],[10,{entryIndex:2}]])},
  sceneCore:{},
 });
 const before=JSON.stringify([...world.visualEntries]);
 const scenes=world.carScenes();
 assert.deepEqual(scenes.map(scene=>[scene.appearanceKey,scene.entryIndex,scene.visibleIds]),[
  ['40e0c600:66b91bdf',0,[2]],['40e0c600:31ed442d',1,[9]],['40e0c600:23f3e9e6',2,[10]],
 ]);
 for(const scene of scenes){
  assert.equal(scene.owner,world);assert.equal(scene.commonCount,11);
  const id=scene.visibleIds[0];
  assert.equal(scene.getCommon(id),world.handler.records.get(id));
  assert.equal(scene.getVisual(id),world.visualRows.get(id));
  assert.equal(scene.getActor(id),world.actors.get(id));
 }
 assert.deepEqual(world.carScene().visibleIds,[2]);
 world.actors.delete(2);
 assert.equal(world.carScene(),null);
 assert.equal(world.carScenes().length,2);
 assert.equal(JSON.stringify([...world.visualEntries]),before);
 world.visualEntries.set(9,7);
 assert.throws(()=>world.carScenes(),/visual entry/);
});
