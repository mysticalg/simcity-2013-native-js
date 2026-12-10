import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeObserveTransactionSceneStart} from '../src/transaction-scene-start.js';
import {nativeStartCoreTransaction} from '../src/core-transaction-start.js';
import {nativeSceneVisualRandomWord} from '../src/scene-visual-random.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transaction-scene-start.json',import.meta.url))),fields=['field0','field4','field8','fieldc','field10','field14','field18','field1c','field20','field24'];
const bits=value=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,value,true);return b.getUint32(0,true);};
test('graphics core-start observer matches256whole original689b00 calls, exact row stores, entry selection and retained words',()=>{
 assert.equal(fixture.cases.length,256);for(const[index,entry]of fixture.cases.entries()){
  const row=Object.fromEntries(fields.map((field,i)=>[field,entry.prior[i]])),state={rows:new Map([[entry.id,row]]),random:{word:entry.seed}},calls=[];
  nativeObserveTransactionSceneStart(state,{entryIndex:entry.entryIndex},entry.id,{appearanceForEntry:i=>entry.appearances[i],setAppearance:(id,appearance)=>calls.push(['appearance',id,appearance]),initializeVisualEvent:(id,key)=>calls.push(['event',id,key]),initializeSubobjects:(entry,id)=>calls.push(['subobjects',entry,id])});
  const words=fields.map((field,i)=>i>=1&&i<=6?bits(row[field]):row[field]);assert.deepEqual({words,randomWord:state.random.word,calls},entry.expected,'native689b00 '+index);
 }
});
test('core observer consumes visual randomness before car startup and also owns registered non-car rows',()=>{
 const scene={rows:new Map(),random:{word:17}},expected={word:17},events=[],p={appearanceForEntry:i=>i+10,setAppearance:(id,index)=>events.push(['appearance',id,index]),initializeVisualEvent:(id,key)=>events.push(['event',id,key]),initializeSubobjects:(entry,id)=>events.push(['subobjects',entry,id])},core={busy:0,observers:[(tx,id)=>nativeObserveTransactionSceneStart(scene,tx,id,p)],handlers:[(id,tx)=>{assert.equal(scene.rows.get(id).field0,nativeSceneVisualRandomWord(expected));events.push(['handler',id,tx.handler]);}]};
 for(const[id,handler,entryIndex]of[[3,0x54abdf8c,2],[4,0x9eebb82f,-1]])nativeStartCoreTransaction(core,id,{id,handler,entryIndex},{resolveHandler:()=>0});
 assert.equal(scene.rows.size,2);assert.equal(scene.random.word,expected.word);assert.equal(core.busy,0);assert.deepEqual(events.map(row=>row[0]),['appearance','event','subobjects','handler','event','subobjects','handler']);assert.equal(scene.rows.get(3).field1c,null,'unwritten scene bytes are not initialized from a fixture');
});
