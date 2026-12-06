import{test}from'node:test';import assert from'node:assert/strict';import{nativeShortcut,constrainedRoadShape}from'../src/native-shortcuts.js';
test('native modifier priority distinguishes menus, zoning, road shapes and utility inspection without consuming browser shortcuts',()=>{
 const roads={roadMenu:true};assert.deepEqual(nativeShortcut({code:'KeyR',shiftKey:true},roads),{type:'tool',tool:'road'});assert.deepEqual(nativeShortcut({code:'KeyR',ctrlKey:true},roads),{type:'tool',tool:'r'});assert.deepEqual(nativeShortcut({code:'KeyR'},roads),{type:'upgrade'});assert.equal(nativeShortcut({code:'KeyR',metaKey:true},roads),null);assert.equal(nativeShortcut({code:'KeyR',ctrlKey:true,shiftKey:true},roads),null);
 assert.deepEqual(nativeShortcut({code:'KeyP',shiftKey:true}),{type:'tool',tool:'power'});assert.deepEqual(nativeShortcut({code:'KeyW',shiftKey:true}),{type:'tool',tool:'water'});assert.deepEqual(nativeShortcut({code:'KeyS',shiftKey:true}),{type:'category',category:'Sewage'});assert.deepEqual(nativeShortcut({code:'KeyO'},roads),{type:'shape',shape:'ellipse'});assert.equal(nativeShortcut({code:'KeyO'}),null,'inspection O remains available for the existing utility switch');
 assert.deepEqual(nativeShortcut({code:'Digit2'}),{type:'speed',speed:3});assert.deepEqual(nativeShortcut({code:'Backquote'}),{type:'pause'});assert.deepEqual(nativeShortcut({code:'F3'}),{type:'budget'});
});
test('Shift constrains only supported native shape branches and releases without changing the selected base mode',()=>{
 for(const [base,held]of [['rectangle','square'],['ellipse','circle'],['arc','arc'],['straight','straight']]){assert.equal(constrainedRoadShape(base,true),held);assert.equal(constrainedRoadShape(base,false),base);}
});
