import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBindRouteTargetStorage,nativeRegisterRouteTarget} from '../src/route-target-registration.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-route-target-registration.json',import.meta.url)));
test('128 whole original directional target registrations preserve lower-bound ties, clipped counts and refresh ordering',()=>{
 assert.equal(fixture.cases.length,128);assert.equal(fixture.lookup,'00c2cf80');
 for(const {input,expected} of fixture.cases){
  const context={totalCount:input.totalCount,field34:input.field34,continuationCounts:structuredClone(input.counts),directional:input.directional.map((paths,side)=>paths.map((records,path)=>({count:input.counts[side][path],records:structuredClone(records)})))};
  const refreshed=[];nativeRegisterRouteTarget(context,input.path,input.direction,input.parameter,input.key,input.delta,{refreshPath:path=>refreshed.push(path)});
  assert.deepEqual({totalCount:context.totalCount,field34:context.field34,counts:context.continuationCounts,directional:context.directional.map(paths=>paths.map(row=>row.records)),refreshed},expected);
 }
});

test('cold target storage aliases the actual count owner and cannot fabricate missing populated target lists',()=>{
 const context={continuationCounts:[[0,0],[0,0]]};nativeBindRouteTargetStorage(context);
 context.continuationCounts[1][1]=3;assert.equal(context.directional[1][1].count,3);
 context.directional[1][1].count=4;assert.equal(context.continuationCounts[1][1],4);
 assert.throws(()=>nativeBindRouteTargetStorage({continuationCounts:[[1],[0]]}),/cannot be inferred/);
});
