import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleQueueInsertion}from'../src/vehicle-queue-insert.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-queue-insert.json',import.meta.url)));
test('queue insertion matches 256 complete native executions with explicit scene lookup/update boundaries',()=>{assert.equal(source.routine,'007270f0');assert.deepEqual(source.providerBoundaries,['0083cba0','00684a30']);assert.equal(source.cases.length,256);for(const[index,row]of source.cases.entries())assert.deepEqual(nativeVehicleQueueInsertion(row.input),row.expected,`original queue insertion ${index}`);});
test('duplicate identity is rejected before scene lookup or flags; the accepted 20-byte copy preserves all words',()=>{
 const input={records:[[0,0,0,0,7]],record:[0x7fc01234,0x80000000,0xff800000,0x3f800000,7],flags:0xffffffff,storedContext:5,displayContext:7},before=structuredClone(input);
 const duplicate=nativeVehicleQueueInsertion(input);assert.equal(duplicate.inserted,false);assert.equal(duplicate.flags,0xffffffff);assert.equal(duplicate.contextQueries,0);assert.deepEqual(input,before);
 const accepted=nativeVehicleQueueInsertion({...input,records:[],pathIndex:-1});assert.equal(accepted.inserted,true);assert.deepEqual(accepted.record,input.record);assert.notEqual(accepted.record,input.record);assert.equal(accepted.flags,0xf7ffffff);assert.equal(accepted.storedContext,5);assert.equal(accepted.displayContext,7);assert.equal(accepted.contextQueries,0);
});
test('context restoration and entering another context retain the native backup and raw flag semantics',()=>{
 const input={records:[],record:[0,0,0,0,4],flags:0x20000000,storedContext:12,displayContext:21,pathIndex:0,pathFlags:0,contextIndex:-1};
 assert.deepEqual(nativeVehicleQueueInsertion(input).sceneChanges,[{agent:4,context:12}]);assert.equal(nativeVehicleQueueInsertion(input).displayContext,12);assert.equal(nativeVehicleQueueInsertion(input).storedContext,-1);
 const entered=nativeVehicleQueueInsertion({...input,flags:0,storedContext:-1,contextIndex:7});assert.equal(entered.storedContext,21);assert.equal(entered.displayContext,7);assert.deepEqual(entered.sceneChanges,[{agent:4,context:7}]);
 const stable=nativeVehicleQueueInsertion({...input,contextIndex:21});assert.deepEqual(stable.sceneChanges,[]);assert.equal(stable.storedContext,12);
});
