import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeRegisterPedestrianRoadTarget}from'../src/pedestrian-target-registration.js';import{nativeRegisterPedestrianRouteTarget}from'../src/pedestrian-point-routing.js';import{nativePedestrianRouteContextConstruct,nativeConfigurePedestrianRouteContext,nativeResizePedestrianRouteTables}from'../src/pedestrian-route-context.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-target-registration.json',import.meta.url)));
test('192 whole original walker road projections preserve zero-handler masks, cubic sampling, target parameter and POINT registration',()=>{
 for(const[index,{input:r,expected}]of fixture.cases.entries()){
  const graph={pointSlots:Array(6).fill(0),pathSlots:[0,0,0],paths:[0,1,2].map(id=>({nodes:[id*2,id*2+1],ringNext:[id*2,id*2+1],nodeRecord:id})),nodeKinds:[0,0,0],nodeFirstEncoded:[0,1,2,3,4,5]},context=nativePedestrianRouteContextConstruct();nativeConfigurePedestrianRouteContext(context,{graph,pathWeights:[[1,1,1],[1,1,1]],allowedKinds:r.mask},null);nativeResizePedestrianRouteTables(context,graph);context.targetRadius84=r.radius;
  const record={position:r.position,path:-7,directionByte:2,parameter:-3.5},queries=[],refreshed=[];
  const result=nativeRegisterPedestrianRoadTarget({roadGraph:graph,identity30:r.identity30},r.key,r.amount,record,context,{
   nearestCurve(position,radius,mask){queries.push({position,radius,mask});return r.hit;},pathCurve:()=>r.curve,
   registerTarget(path,parameter,key,amount){nativeRegisterPedestrianRouteTarget(context,path,parameter,key,amount);refreshed.push(path);},
  });
  assert.deepEqual({result,path:record.path,directionByte:record.directionByte,parameter:record.parameter,totalCount:context.totalCount,field34:context.field34,pathTargets:context.pathTargets,refreshed,queries},expected,`original walker target ${index}`);
 }
});
