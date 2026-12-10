import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeSelectPedestrianPointDirection}from'../src/pedestrian-point-routing.js';import{nativePedestrianRouteContextConstruct,nativeConfigurePedestrianRouteContext,nativeResizePedestrianRouteTables}from'../src/pedestrian-route-context.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-point-direction.json',import.meta.url)));
test('384 whole original POINT direction selections retain target availability, endpoint costs and exact signed RNG state',()=>{
 assert.equal(fixture.cases.length,384);for(const[index,{input:r,expected}]of fixture.cases.entries()){
  const graph={pointSlots:[0,0],pathSlots:[0],paths:[{nodes:[0,1],ringNext:[0,1],nodeRecord:0}],nodeKinds:[0],nodeFirstEncoded:[0,1]},s=nativePedestrianRouteContextConstruct();nativeConfigurePedestrianRouteContext(s,{graph,pathWeights:[[r.weights[0]],[r.weights[1]]],allowedKinds:[1,0,0,0,0,0,0,0]},null);nativeResizePedestrianRouteTables(s,graph);s.pathTargets[0]={count:r.count,records:r.records};s.nodeCosts[0].value=r.nodeValues[0];s.nodeCosts[1].value=r.nodeValues[1];s.scale80=r.scale80;s.configuration.float74=r.float74;s.randomWord68=r.randomWord68;
  const direction=nativeSelectPedestrianPointDirection(s,0,r.parameter,r.counts);assert.deepEqual({direction,randomWord68:s.randomWord68},expected,`native direction ${index}`);
 }
});
