import test from 'node:test';
import assert from 'node:assert/strict';
import {NativeWorkerGraphics} from '../src/native-worker-graphics.js';
import {nativeSceneVisualRandomWord} from '../src/scene-visual-random.js';

test('a construction Signal using a genuine Vehicle prototype receives its source visual row before forwarding to Vehicle',()=>{
 const core={observers:[]},random={word:12345},expected={...random};
 const world={core,random,entryKeys:['40e0c600:87aa975c'],visualRows:new Map()};
 const graphics=new NativeWorkerGraphics(core,random);graphics.bindWorld(world);
 const transaction={entryIndex:0,handler:0x34f64dcd};
 const expectedWord=nativeSceneVisualRandomWord(expected);
 core.observers[0](transaction,7);
 assert.equal(world.visualRows.get(7).field0,expectedWord);assert.deepEqual(random,expected);
 assert.equal(graphics.appearances.get(7),0);assert.deepEqual(graphics.events.get(7),[0x0bec869b]);
 assert.equal(graphics.subobjects.get(7).size,0);
 assert.equal(graphics.units.size,0,'A transaction visual does not manufacture a Unit graphics/spawn instance');
});
