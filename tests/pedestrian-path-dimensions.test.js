import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativePedestrianBasePathOffset,nativePedestrianPathWidth,nativePedestrianPathOffset,nativePedestrianPathStyleIndex}from'../src/pedestrian-path-dimensions.js';
import{nativePedestrianRuntimeSource}from'../src/pedestrian-runtime.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-pedestrian-path-dimensions.json'));
test('walker width/offset/mode fallbacks match384 whole original73ac30/73fb50/73fc40 executions',()=>{
 assert.equal(fixture.cases.length,384);assert.equal(fixture.motionCaptureSha256,nativePedestrianRuntimeSource.motionReceiptSha256);
 for(const row of fixture.cases){const state={styles:row.styles,definitionCount:()=>row.definitions.length,definitionForKind:kind=>row.definitions[kind]};assert.equal(nativePedestrianBasePathOffset(state,row.kind),row.baseOffset);assert.equal(nativePedestrianPathWidth(state,row.actor,row.kind,row.span),row.width);assert.equal(nativePedestrianPathOffset(state,row.actor,row.kind,row.span),row.offset);}
});
test('walker private kind derives from actual graph metadata once and preserves the shared cached slot',()=>{
 const actor={flags:0x5000000,sourceReference:[7,19],sourceInstance54:2},source={pathRows:[{ownerType:-1}]},unit={definitionId:42},graph={paths:[{nodeRecord:0}],nodeKinds:[153]},state={publicProfiles:[{styleIndex:91}]};let lookups=0;
 const providers={sourceForReference:reference=>{assert.deepEqual(reference,[7,19]);return source;},unitForReference:()=>unit,resolveUnitSceneForUnit:(actual,definition,instance)=>{lookups++;assert.equal(actual,unit);assert.equal(definition,42);assert.equal(instance,2);return {graph};}};
 assert.equal(nativePedestrianPathStyleIndex(state,actor,0,providers),153);assert.equal(source.pathRows[0].ownerType,153);assert.equal(nativePedestrianPathStyleIndex(state,actor,0,providers),153);assert.equal(lookups,1);assert.equal(nativePedestrianPathStyleIndex(state,{flags:0},0),91);
 source.pathRows[0].ownerType=-1;assert.equal(nativePedestrianPathStyleIndex(state,actor,0,{...providers,unitForReference:()=>null}),-1);assert.equal(source.pathRows[0].ownerType,-1);assert.equal(nativePedestrianPathStyleIndex(state,actor,0,{...providers,sourceForReference:()=>null}),-1);
});
