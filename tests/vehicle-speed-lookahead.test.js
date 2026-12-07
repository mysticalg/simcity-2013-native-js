import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehiclePathSpeedLimit,nativeVehicleSpeedLookahead} from '../src/vehicle-speed-lookahead.js';
import {nativeVehicleCachedPathAt} from '../src/vehicle-cache-query.js';
import {nativeCarDestinationDistance} from '../src/car-destination-distance.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-queries.json',import.meta.url))),MAX=Math.fround(3.4028234663852886e38);
function setup(input){
 const r=structuredClone(input),calls=[],actor={rows:r.rows,controlByte:r.controlByte,field164:r.field164},context={},state={roadGraph:{},distance2a4:r.distance2a4,primary:r.paths.map(path=>({samples:path.samples,speedRanges:path.ranges})),speedLimits:r.limits};let selected=0;
 const p={getCommon:id=>{assert.equal(id,7);return {sinkIndex:5};},contextForSink(sink,flag){assert.equal(sink,5);assert.equal(flag,true);calls.push(['context',sink,flag]);return context;},selectRoute(value,request){assert.equal(value,context);calls.push(['select',{...request}]);const choice=r.selections[selected++];assert.ok(choice,'native selection fixture exhausted');if(choice.actorControl!==null)actor.controlByte=choice.actorControl;return {encoded:choice.encoded,controlBit:choice.controlBit};}};
 return {r,actor,state,p,calls};
}
test('path speed-limit queries match 384 original interval scans and actual unsigned lower_bound lookups',()=>{
 assert.equal(source.pathCases.length,384);assert.ok(source.routines.includes('0082cf80'));
 for(const[index,row]of source.pathCases.entries()){const v=setup(row.input),output={parameter:v.r.oldParameter,speed:-7};nativeVehiclePathSpeedLimit(v.state,v.r.path,v.r.direction,v.r.start,v.r.end,output);assert.deepEqual(output,row.expected,`original interval speed query ${index}`);}
});
test('cache lookup and beyond-cache selections match 384 complete original executions without persisting temporary control bits',()=>{
 assert.equal(source.cacheCases.length,384);
 for(const[index,row]of source.cacheCases.entries()){const v=setup(row.input),encoded=nativeVehicleCachedPathAt(v.state,v.actor,7,v.r.index,v.p);assert.deepEqual({encoded,controlByte:v.actor.controlByte,calls:v.calls},row.expected,`original cached-path lookup ${index}`);}
});
test('384 complete original lookaheads compose real interval lookup, cache traversal and lane arithmetic',()=>{
 assert.equal(source.lookCases.length,384);
 for(const[index,row]of source.lookCases.entries()){const v=setup(row.input),result=nativeVehicleSpeedLookahead(v.state,{agentId:7,previousParameter:v.r.parameter},v.actor,v.p);assert.deepEqual({...result,controlByte:v.actor.controlByte,calls:v.calls},row.expected,`original speed lookahead ${index}`);}
});
test('equal minimum speeds retain the first source interval rather than sorting by distance',()=>{
 const state={primary:[{speedRanges:[{key:1,start:.5,end:.8},{key:2,start:.2,end:.3}]}],speedLimits:[{key:1,value:10},{key:2,value:10}]},out={parameter:.123};nativeVehiclePathSpeedLimit(state,0,0,0,1,out);assert.deepEqual(out,{parameter:.5,speed:10});
});
test('empty interval tables preserve the old parameter without requiring an unused limit registry',()=>{
 const out={parameter:.125};nativeVehiclePathSpeedLimit({primary:[{speedRanges:[]}]},0,0,0,1,out);assert.deepEqual(out,{parameter:.125,speed:MAX});
 assert.throws(()=>nativeVehiclePathSpeedLimit({primary:[{speedRanges:[{key:1,start:0,end:1}]}]},0,0,0,1,{}),/registry required/);
});
test('entry/crossing/stationary destination guards match 256 original early returns without inventing ordinary-road traversal',()=>{
 assert.equal(source.destinationGuards.length,256);for(const row of source.destinationGuards)assert.equal(nativeCarDestinationDistance(row.input),row.expected);
 assert.throws(()=>nativeCarDestinationDistance({flags:0,currentSpeed:1}),/moving-road destination traversal required/);
});
