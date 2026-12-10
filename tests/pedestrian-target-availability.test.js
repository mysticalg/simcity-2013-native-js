import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeAppendPedestrianTargetAvailability}from'../src/pedestrian-target-availability.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-target-availability.json',import.meta.url)));
test('256 original walker target availability producers preserve signed shares, duplicate keys, matching paths and retained vector contents',()=>{
 assert.equal(fixture.cases.length,256);for(const[index,row]of fixture.cases.entries()){
  const context={pathTargets:[]};context.pathTargets[row.path]={records:row.keys.map(key=>({key}))};const points=new Map(Object.entries(row.points).map(([key,value])=>[Number(key),value])),output=[...row.initial];nativeAppendPedestrianTargetAvailability(context,row.path,points,output,{targetForIndex:key=>({capacity:row.capacities[key]})});assert.deepEqual(output,row.expected,`native availability ${index}`);
 }
});
