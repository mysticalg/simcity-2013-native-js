import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSceneVisualRandomWord} from '../src/scene-visual-random.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-scene-visual-random.json',import.meta.url)));
test('scene visual field0 and shared RNG match1029 whole original689b00 initializations',()=>{
 assert.equal(fixture.cases.length,1029);const bytes=new Set();
 for(const row of fixture.cases){const random={word:row.seed},word=nativeSceneVisualRandomWord(random);assert.equal(word,row.word);assert.equal(random.word,row.randomWord);bytes.add(word&255);}
 assert.ok(bytes.size>245,'reference seeds exercise the paint byte range');
});
test('visual random draw requires an explicit shared state and permits the native zero seed',()=>{
 for(const state of [null,{}, {word:-1},{word:2**32},{word:1.5}])assert.throws(()=>nativeSceneVisualRandomWord(state),/shared scene random/);
 const state={word:0};assert.equal(nativeSceneVisualRandomWord(state),0);assert.equal(state.word,12345);
});
