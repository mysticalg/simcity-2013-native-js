import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativePedestrianInitialPublicLane,nativePedestrianEntrySide}from'../src/pedestrian-road-entry.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-road-entry.json',import.meta.url)));
test('192 original public walker lanes preserve validity, style lanes, jitter and both road RNG draws',()=>{
 for(const[index,{input:r,expected}]of fixture.laneCases.entries()){const random={word:r.randomWord},value=Math.fround(nativePedestrianInitialPublicLane(r,7,random,{transactionReference:()=>({slot:7,stamp:19}),resolveTransactionReference:()=>r.valid?7:-1}));assert.deepEqual({value,randomWord:random.word},expected,`native initial lane ${index}`);}
});
test('192 original public walker entry sides preserve full cubic projection and actual handedness',()=>{
 for(const[index,{input:r,expected}]of fixture.sideCases.entries())assert.equal(nativePedestrianEntrySide({position:r.position},r.curve,r.parameter,r.leftHandTraffic),expected,`native entry side ${index}`);
});
