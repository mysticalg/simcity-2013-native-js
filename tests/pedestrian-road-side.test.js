import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativePedestrianPublicPathCurve,nativePedestrianPublicCurvePoint,nativePedestrianRoadSideSign}from'../src/pedestrian-road-side.js';import{nativePedestrianUnitPathCurve}from'../src/pedestrian-unit-attachment.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-road-side.json',import.meta.url)));
test('256 whole original walker curve and side compositions preserve both cubic branches, extrapolation, primary endpoints and actual orientation',()=>{
 assert.equal(fixture.cases.length,256);for(const[index,r]of fixture.cases.entries()){
  const curve=nativePedestrianPublicPathCurve(r.graph,0),point=nativePedestrianPublicCurvePoint(curve,r.parameter),state={roadGraph:r.graph,primary:[{nodes:[0,1]}]},signs=[];
  for(const privatePath of[false,true])for(const direction of[0,1])signs.push(nativePedestrianRoadSideSign(state,0,direction,r.query,r.parameter,{axis:r.axis,...(privatePath?{pathCurve:path=>nativePedestrianUnitPathCurve(r.graph,path)}:{})}));assert.deepEqual({curve,point,signs},r.expected,`original walker side ${index}`);
 }
});
