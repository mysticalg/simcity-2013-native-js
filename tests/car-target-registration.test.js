import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRegisterCarRoadTarget,nativeCarTargetSearchRadius} from '../src/car-target-registration.js';
import {nativeBindRouteTargetStorage} from '../src/route-target-registration.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-target-registration.json',import.meta.url)));

test('160 complete original target projections join genuine side determination and directional insertion',()=>{
 assert.equal(fixture.cases.length,160);assert.equal(fixture.sample,'00624b10');
 for(const {input,expected} of fixture.cases){
  const context={totalCount:0,field34:0,continuationCounts:[[0,0,0],[0,0,0]],targetRadius84:input.radius,allowedKinds:input.mask};nativeBindRouteTargetStorage(context);
  const record={position:input.position,path:input.initialPath,directionByte:input.initialDirection},queries=[],refreshed=[];
  const result=nativeRegisterCarRoadTarget({roadGraph:{}},input.key,input.amount,record,context,{
   nearestCurve:(position,radius,mask)=>{queries.push({position,radius,mask});return input.hit;},pathCurve:()=>input.curve,refreshPath:path=>refreshed.push(path),
  });
  assert.deepEqual({result,path:record.path,directionByte:record.directionByte,totalCount:context.totalCount,field34:context.field34,directional:context.directional,refreshed,queries},expected);
 }
});

test('the search radius is the original inherited context constructor value',()=>{
 assert.equal(nativeCarTargetSearchRadius,30);
});
